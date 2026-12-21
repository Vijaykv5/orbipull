use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, TransferChecked};
use ephemeral_vrf_sdk::anchor::{vrf, vrf_callback};
use ephemeral_vrf_sdk::instructions::{
    create_request_scoped_randomness_ix, RequestRandomnessParams,
};
use ephemeral_vrf_sdk::types::SerializableAccountMeta;

declare_id!("6JfQ21ZbYu486rf7FNA1hekPMHcnKCgAoiJGE6TQzus4");

const PRICE: u64 = 1_000_000;
const MAX_RETURN: u64 = 950_000;
const ALLOCATION: u64 = 200_000;
// Maximum simultaneous obligation: return + owner + lottery = 1.35 USDC.
const MAX_OBLIGATION: u64 = MAX_RETURN + ALLOCATION * 2;
const ODDS_VERSION: u8 = 1;
const REFUND_AFTER_SECONDS: i64 = 24 * 60 * 60;

mod lottery;
use ephemeral_rollups_sdk::{
    anchor::ephemeral, cpi::DelegateConfig, ephem::MagicIntentBundleBuilder,
};
use lottery::*;

#[ephemeral]
#[program]
pub mod orbipull {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        require!(ctx.accounts.mint.decimals == 6, GameError::InvalidMint);
        require!(
            ctx.accounts.owner.key() != ctx.accounts.lottery.key(),
            GameError::InvalidDestination
        );
        let game = &mut ctx.accounts.game;
        game.admin = ctx.accounts.admin.key();
        game.mint = ctx.accounts.mint.key();
        game.vault = ctx.accounts.vault.key();
        game.owner = ctx.accounts.owner.key();
        game.lottery = ctx.accounts.lottery.key();
        game.bump = ctx.bumps.game;
        game.paused = true; // Fund the vault before accepting rolls.
        game.locked = 0;
        Ok(())
    }

    pub fn set_paused(ctx: Context<Admin>, paused: bool) -> Result<()> {
        ctx.accounts.game.paused = paused;
        Ok(())
    }

    pub fn withdraw_reserve(ctx: Context<WithdrawReserve>, amount: u64) -> Result<()> {
        let game = &ctx.accounts.game;
        require!(
            ctx.accounts
                .vault
                .amount
                .checked_sub(game.locked)
                .ok_or(GameError::InsufficientReserve)?
                >= amount,
            GameError::InsufficientReserve
        );
        let signer: &[&[u8]] = &[b"game", &[game.bump]];
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.vault.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.destination.to_account_info(),
                    authority: game.to_account_info(),
                },
                &[signer],
            ),
            amount,
            6,
        )?;
        Ok(())
    }

    pub fn open_round(ctx: Context<OpenRound>, id: i64) -> Result<()> {
        require!(
            Clock::get()?.unix_timestamp.div_euclid(PERIOD) == id,
            GameError::InvalidRound
        );
        ctx.accounts.round.id = id;
        Ok(())
    }

    pub fn delegate_round(ctx: Context<DelegateRound>, id: i64, validator: Pubkey) -> Result<()> {
        {
            let mut data = ctx.accounts.round.try_borrow_mut_data()?;
            let mut round = Round::try_deserialize(&mut &data[..])?;
            require!(round.id == id, GameError::InvalidRound);
            round.freeze(Clock::get()?.unix_timestamp)?;
            round.try_serialize(&mut &mut data[..])?;
        }
        ctx.accounts.delegate_round(
            &ctx.accounts.admin,
            &[b"round", &id.to_le_bytes()],
            DelegateConfig {
                validator: Some(validator),
                ..Default::default()
            },
        )?;
        Ok(())
    }

    pub fn request_winner(ctx: Context<RequestWinner>) -> Result<()> {
        ctx.accounts.request()
    }

    pub fn select_winner(ctx: Context<SelectWinner>, randomness: [u8; 32]) -> Result<()> {
        let round = &mut ctx.accounts.round;
        round.select(randomness)?;
        emit!(WinnerSelected {
            round_id: round.id,
            entry: round.winner,
            randomness
        });
        Ok(())
    }

    pub fn publish_winner(ctx: Context<PublishWinner>) -> Result<()> {
        require!(
            ctx.accounts.round.phase == Phase::Drawn,
            GameError::InvalidRound
        );
        MagicIntentBundleBuilder::new(
            ctx.accounts.payer.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[ctx.accounts.round.to_account_info()])
        .build_and_invoke()?;
        Ok(())
    }

    pub fn claim_prize(ctx: Context<ClaimPrize>) -> Result<()> {
        let amount = ctx.accounts.round.prize(&ctx.accounts.ticket)?;
        let game = &ctx.accounts.game;
        let signer: &[&[u8]] = &[b"game", &[game.bump]];
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.lottery.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.player_tokens.to_account_info(),
                    authority: game.to_account_info(),
                },
                &[signer],
            ),
            amount,
            6,
        )?;
        ctx.accounts.ticket.claimed = true;
        emit!(PrizePaid {
            round_id: ctx.accounts.round.id,
            player: ctx.accounts.player.key(),
            amount
        });
        Ok(())
    }

    pub fn roll(ctx: Context<Roll>, nonce: u64) -> Result<()> {
        let game = &mut ctx.accounts.game;
        require!(!game.paused, GameError::Paused);
        require!(
            ctx.accounts.vault.amount >= game.locked,
            GameError::InsufficientReserve
        );
        // Only unencumbered reserve plus the incoming price can back this request.
        let available = ctx.accounts.vault.amount - game.locked;
        require!(
            available.checked_add(PRICE).ok_or(GameError::Overflow)? >= MAX_OBLIGATION,
            GameError::InsufficientReserve
        );
        let next_locked = game
            .locked
            .checked_add(MAX_OBLIGATION)
            .ok_or(GameError::Overflow)?;
        let transfer = TransferChecked {
            from: ctx.accounts.player_tokens.to_account_info(),
            mint: ctx.accounts.mint.to_account_info(),
            to: ctx.accounts.vault.to_account_info(),
            authority: ctx.accounts.player.to_account_info(),
        };
        token::transfer_checked(
            CpiContext::new(ctx.accounts.token_program.key(), transfer),
            PRICE,
            6,
        )?;
        game.locked = next_locked;
        let ticket = &mut ctx.accounts.ticket;
        ticket.player = ctx.accounts.player.key();
        ticket.nonce = nonce;
        ticket.status = 1;
        ticket.odds_version = ODDS_VERSION;
        ticket.paid = PRICE;
        ticket.requested_at = Clock::get()?.unix_timestamp;
        ticket.bump = ctx.bumps.ticket;
        ctx.accounts.round.register(ticket.requested_at)?;
        ticket.round_id = ctx.accounts.round.id;
        let seed = solana_sha256_hasher::hashv(&[
            b"orbipull-roll-v1",
            ctx.accounts.player.key().as_ref(),
            &nonce.to_le_bytes(),
        ])
        .to_bytes();
        let callback_accounts = [
            game.key(),
            ticket.key(),
            ctx.accounts.round.key(),
            ctx.accounts.vault.key(),
            ctx.accounts.player_tokens.key(),
            ctx.accounts.owner.key(),
            ctx.accounts.lottery.key(),
            ctx.accounts.mint.key(),
            ctx.accounts.token_program.key(),
        ];
        let ix = create_request_scoped_randomness_ix(RequestRandomnessParams {
            payer: ctx.accounts.player.key(),
            oracle_queue: ctx.accounts.oracle_queue.key(),
            callback_program_id: ID,
            callback_discriminator: instruction::Settle::DISCRIMINATOR.to_vec(),
            caller_seed: seed,
            accounts_metas: Some(
                callback_accounts
                    .iter()
                    .enumerate()
                    .map(|(i, key)| SerializableAccountMeta {
                        pubkey: *key,
                        is_signer: false,
                        is_writable: i < 7,
                    })
                    .collect(),
            ),
            ..Default::default()
        });
        let ticket_key = ticket.key();
        let player_key = ticket.player;
        ctx.accounts
            .invoke_signed_vrf(&ctx.accounts.player.to_account_info(), &ix)?;
        emit!(RollRequested {
            player: player_key,
            nonce,
            ticket: ticket_key
        });
        Ok(())
    }

    pub fn settle(ctx: Context<Settle>, randomness: [u8; 32]) -> Result<()> {
        let ticket = &mut ctx.accounts.ticket;
        require!(ticket.status == 1, GameError::AlreadySettled);
        let (tier, cents) = outcome(&randomness)?;
        let amount = u64::from(cents) * 10_000;
        let game = &mut ctx.accounts.game;
        game.locked = game
            .locked
            .checked_sub(MAX_OBLIGATION)
            .ok_or(GameError::Overflow)?;
        let signer: &[&[u8]] = &[b"game", &[game.bump]];
        let token_program = ctx.accounts.token_program.key();
        let mint = ctx.accounts.mint.to_account_info();
        let vault = ctx.accounts.vault.to_account_info();
        let authority = game.to_account_info();
        for (to, value) in [
            (ctx.accounts.player_tokens.to_account_info(), amount),
            (ctx.accounts.owner.to_account_info(), ALLOCATION),
            (ctx.accounts.lottery.to_account_info(), ALLOCATION),
        ] {
            token::transfer_checked(
                CpiContext::new_with_signer(
                    token_program,
                    TransferChecked {
                        from: vault.clone(),
                        mint: mint.clone(),
                        to,
                        authority: authority.clone(),
                    },
                    &[signer],
                ),
                value,
                6,
            )?;
        }
        ticket.entry = ctx.accounts.round.resolve(true)?;
        ticket.status = 2;
        ticket.tier = tier;
        ticket.return_amount = amount;
        ticket.randomness = randomness;
        ticket.settled_at = Clock::get()?.unix_timestamp;
        emit!(RollSettled {
            round_id: ticket.round_id,
            entry: ticket.entry,
            player: ticket.player,
            nonce: ticket.nonce,
            tier,
            return_amount: amount,
            randomness
        });
        Ok(())
    }

    pub fn expire_roll(ctx: Context<ExpireRoll>) -> Result<()> {
        let ticket = &mut ctx.accounts.ticket;
        require!(ticket.status == 1, GameError::AlreadySettled);
        require!(
            Clock::get()?.unix_timestamp
                >= ticket
                    .requested_at
                    .checked_add(REFUND_AFTER_SECONDS)
                    .ok_or(GameError::Overflow)?,
            GameError::RefundTooEarly
        );
        ctx.accounts.round.resolve(false)?;
        // Keep the reserve locked until the player collects, even during delegation.
        ticket.status = 4;
        Ok(())
    }

    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        let ticket = &mut ctx.accounts.ticket;
        require!(ticket.status == 4, GameError::AlreadySettled);
        let game = &mut ctx.accounts.game;
        game.locked = game
            .locked
            .checked_sub(MAX_OBLIGATION)
            .ok_or(GameError::Overflow)?;
        let signer: &[&[u8]] = &[b"game", &[game.bump]];
        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                TransferChecked {
                    from: ctx.accounts.vault.to_account_info(),
                    mint: ctx.accounts.mint.to_account_info(),
                    to: ctx.accounts.player_tokens.to_account_info(),
                    authority: game.to_account_info(),
                },
                &[signer],
            ),
            PRICE,
            6,
        )?;

        ticket.status = 3;
        emit!(RollRefunded {
            player: ticket.player,
            nonce: ticket.nonce
        });
        Ok(())
    }
}

// Rejection sampling produces uniform tier and cent indices without modulo bias.
fn uniform(bytes: &[u8; 32], domain: &[u8], range: u8) -> Result<u8> {
    let limit = (256 / u16::from(range)) * u16::from(range);
    for counter in 0..4u8 {
        let sample = solana_sha256_hasher::hashv(&[domain, bytes, &[counter]]).to_bytes();
        for value in sample {
            if u16::from(value) < limit {
                return Ok(value % range);
            }
        }
    }
    err!(GameError::RandomnessExhausted)
}
fn outcome(bytes: &[u8; 32]) -> Result<(u8, u8)> {
    let draw = uniform(bytes, b"tier", 100)?;
    let (tier, low, count) = match draw {
        0..=69 => (0, 40, 10),
        70..=89 => (1, 50, 15),
        90..=97 => (2, 65, 15),
        _ => (3, 80, 16),
    };
    Ok((tier, low + uniform(bytes, b"amount", count)?))
}

#[account]
#[derive(InitSpace)]
pub struct Game {
    pub admin: Pubkey,
    pub mint: Pubkey,
    pub vault: Pubkey,
    pub owner: Pubkey,
    pub lottery: Pubkey,
    pub locked: u64,
    pub bump: u8,
    pub paused: bool,
}
#[account]
#[derive(InitSpace, Default)]
pub struct Ticket {
    pub round_id: i64,
    pub entry: u64,
    pub claimed: bool,
    pub player: Pubkey,
    pub nonce: u64,
    pub status: u8,
    pub odds_version: u8,
    pub paid: u64,
    pub tier: u8,
    pub return_amount: u64,
    pub randomness: [u8; 32],
    pub requested_at: i64,
    pub settled_at: i64,
    pub bump: u8,
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    pub mint: Box<Account<'info, Mint>>,
    #[account(init, payer = admin, space = 8 + Game::INIT_SPACE, seeds = [b"game"], bump)]
    pub game: Box<Account<'info, Game>>,
    #[account(init, payer = admin, token::mint = mint, token::authority = game)]
    pub vault: Box<Account<'info, TokenAccount>>,
    #[account(token::mint = mint)]
    pub owner: Box<Account<'info, TokenAccount>>,
    #[account(init, payer = admin, token::mint = mint, token::authority = game)]
    pub lottery: Box<Account<'info, TokenAccount>>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}
#[derive(Accounts)]
pub struct Admin<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [b"game"], bump = game.bump, has_one = admin)]
    pub game: Box<Account<'info, Game>>,
}
#[derive(Accounts)]
pub struct WithdrawReserve<'info> {
    pub admin: Signer<'info>,
    #[account(seeds = [b"game"], bump = game.bump, has_one = admin, has_one = mint)]
    pub game: Box<Account<'info, Game>>,
    #[account(mut, address = game.vault, token::mint = mint, token::authority = game)]
    pub vault: Box<Account<'info, TokenAccount>>,
    #[account(mut, token::mint = mint, constraint = destination.key() != vault.key())]
    pub destination: Box<Account<'info, TokenAccount>>,
    pub mint: Box<Account<'info, Mint>>,
    pub token_program: Program<'info, Token>,
}
#[vrf]
#[derive(Accounts)]
#[instruction(nonce: u64)]
pub struct Roll<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(mut, seeds = [b"game"], bump = game.bump, has_one = mint,
        constraint = game.owner == owner.key(), constraint = game.lottery == lottery.key())]
    pub game: Box<Account<'info, Game>>,
    #[account(init, payer = player, space = 8 + Ticket::INIT_SPACE,
        seeds = [b"ticket", player.key().as_ref(), &nonce.to_le_bytes()], bump)]
    pub ticket: Box<Account<'info, Ticket>>,
    #[account(mut, seeds = [b"round", &round.id.to_le_bytes()], bump)]
    pub round: Box<Account<'info, Round>>,
    #[account(mut, address = game.vault, token::mint = mint, token::authority = game)]
    pub vault: Box<Account<'info, TokenAccount>>,
    #[account(mut, token::mint = mint, token::authority = player)]
    pub player_tokens: Box<Account<'info, TokenAccount>>,
    #[account(mut, address = game.owner)]
    pub owner: Box<Account<'info, TokenAccount>>,
    #[account(mut, address = game.lottery)]
    pub lottery: Box<Account<'info, TokenAccount>>,
    pub mint: Box<Account<'info, Mint>>,
    pub token_program: Program<'info, Token>,
    /// CHECK: MagicBlock VRF queue is pinned to its published base-layer address.
    #[account(mut, address = ephemeral_vrf_sdk::consts::DEFAULT_QUEUE)]
    pub oracle_queue: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}
#[vrf_callback]
#[derive(Accounts)]
pub struct Settle<'info> {
    #[account(mut, seeds = [b"game"], bump = game.bump, has_one = mint,
        constraint = game.owner == owner.key(), constraint = game.lottery == lottery.key())]
    pub game: Box<Account<'info, Game>>,
    #[account(mut, seeds = [b"ticket", ticket.player.as_ref(), &ticket.nonce.to_le_bytes()], bump = ticket.bump,
        constraint = ticket.player == player_tokens.owner)]
    pub ticket: Box<Account<'info, Ticket>>,
    #[account(mut, seeds = [b"round", &ticket.round_id.to_le_bytes()], bump)]
    pub round: Box<Account<'info, Round>>,
    #[account(mut, address = game.vault, token::mint = mint, token::authority = game)]
    pub vault: Box<Account<'info, TokenAccount>>,
    #[account(mut, token::mint = mint)]
    pub player_tokens: Box<Account<'info, TokenAccount>>,
    #[account(mut, address = game.owner, token::mint = mint)]
    pub owner: Box<Account<'info, TokenAccount>>,
    #[account(mut, address = game.lottery, token::mint = mint)]
    pub lottery: Box<Account<'info, TokenAccount>>,
    pub mint: Box<Account<'info, Mint>>,
    pub token_program: Program<'info, Token>,
}
#[derive(Accounts)]
pub struct ExpireRoll<'info> {
    #[account(mut, seeds = [b"ticket", ticket.player.as_ref(), &ticket.nonce.to_le_bytes()], bump = ticket.bump)]
    pub ticket: Box<Account<'info, Ticket>>,
    #[account(mut, seeds = [b"round", &ticket.round_id.to_le_bytes()], bump)]
    pub round: Box<Account<'info, Round>>,
}

#[derive(Accounts)]
pub struct Refund<'info> {
    pub player: Signer<'info>,
    #[account(mut, seeds = [b"game"], bump = game.bump, has_one = mint)]
    pub game: Box<Account<'info, Game>>,
    #[account(mut, seeds = [b"ticket", player.key().as_ref(), &ticket.nonce.to_le_bytes()],
        bump = ticket.bump, constraint = ticket.player == player.key())]
    pub ticket: Box<Account<'info, Ticket>>,
    #[account(mut, address = game.vault, token::mint = mint, token::authority = game)]
    pub vault: Box<Account<'info, TokenAccount>>,
    #[account(mut, token::mint = mint, token::authority = player)]
    pub player_tokens: Box<Account<'info, TokenAccount>>,
    pub mint: Box<Account<'info, Mint>>,
    pub token_program: Program<'info, Token>,
}
#[event]
pub struct RollRequested {
    pub player: Pubkey,
    pub nonce: u64,
    pub ticket: Pubkey,
}
#[event]
pub struct RollSettled {
    pub round_id: i64,
    pub entry: u64,
    pub player: Pubkey,
    pub nonce: u64,
    pub tier: u8,
    pub return_amount: u64,
    pub randomness: [u8; 32],
}
#[event]
pub struct RollRefunded {
    pub player: Pubkey,
    pub nonce: u64,
}
#[error_code]
pub enum GameError {
    #[msg("Round time, pending rolls or draw phase disallows this action")]
    InvalidRound,
    #[msg("Expected the unclaimed winning ticket for this round")]
    InvalidWinner,
    #[msg("Game is paused")]
    Paused,
    #[msg("USDC mint must use six decimals")]
    InvalidMint,
    #[msg("Vault lacks the reserve needed for the maximum payout")]
    InsufficientReserve,
    #[msg("Arithmetic overflow")]
    Overflow,
    #[msg("VRF request already settled")]
    AlreadySettled,
    #[msg("Randomness could not be sampled uniformly")]
    RandomnessExhausted,
    #[msg("Refund is available 24 hours after the request")]
    RefundTooEarly,
    #[msg("Owner and lottery token accounts must differ")]
    InvalidDestination,
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn boundaries() {
        for n in 0..=255u8 {
            let (tier, cents) = outcome(&[n; 32]).unwrap();
            let (low, high) = [(40, 49), (50, 64), (65, 79), (80, 95)][tier as usize];
            assert!((low..=high).contains(&cents));
        }
    }

    #[test]
    fn distribution_is_close_to_published_odds() {
        let mut counts = [0u32; 4];
        let mut total_cents = 0u32;
        for n in 0..10_000u32 {
            let seed = solana_sha256_hasher::hashv(&[b"test-seed", &n.to_le_bytes()]).to_bytes();
            let (tier, cents) = outcome(&seed).unwrap();
            counts[tier as usize] += 1;
            total_cents += u32::from(cents);
        }
        for (observed, expected) in counts.into_iter().zip([7000, 2000, 800, 200]) {
            assert!(observed.abs_diff(expected) < 250);
        }
        assert!(total_cents.abs_diff(500_600) < 15_000);
    }
}
