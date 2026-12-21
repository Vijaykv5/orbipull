use super::*;
use ephemeral_rollups_sdk::anchor::{commit, delegate};

pub const PERIOD: i64 = 48 * 3600;

#[account]
#[derive(InitSpace, Default)]
pub struct Round {
    pub id: i64,
    pub pending: u64,
    pub entries: u64,
    pub phase: Phase,
    pub randomness: [u8; 32],
    pub winner: u64,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, InitSpace, Default, PartialEq)]
pub enum Phase {
    #[default]
    Open,
    Delegated,
    Requested,
    Drawn,
}

impl Round {
    pub fn register(&mut self, now: i64) -> Result<()> {
        require!(
            self.phase == Phase::Open && now.div_euclid(PERIOD) == self.id,
            GameError::InvalidRound
        );
        self.pending = self.pending.checked_add(1).ok_or(GameError::Overflow)?;
        Ok(())
    }

    pub fn resolve(&mut self, settled: bool) -> Result<u64> {
        require!(self.phase == Phase::Open, GameError::InvalidRound);
        self.pending = self.pending.checked_sub(1).ok_or(GameError::Overflow)?;
        let index = self.entries;
        if settled {
            self.entries = index.checked_add(1).ok_or(GameError::Overflow)?;
        }
        Ok(index)
    }

    pub fn freeze(&mut self, now: i64) -> Result<()> {
        require!(
            self.phase == Phase::Open
                && self.id < now.div_euclid(PERIOD)
                && self.pending == 0
                && self.entries > 0,
            GameError::InvalidRound
        );
        self.phase = Phase::Delegated;
        Ok(())
    }

    pub fn select(&mut self, bytes: [u8; 32]) -> Result<()> {
        require!(
            self.phase == Phase::Requested && self.entries > 0,
            GameError::InvalidRound
        );
        // Reject the short prefix so the accepted interval divides evenly.
        let threshold = self.entries.wrapping_neg() % self.entries;
        for counter in 0..32u8 {
            let digest = solana_sha256_hasher::hashv(&[b"orbipull-winner-v1", &bytes, &[counter]])
                .to_bytes();
            let value = u64::from_le_bytes(digest[..8].try_into().unwrap());
            if value >= threshold {
                self.winner = value % self.entries;
                self.randomness = bytes;
                self.phase = Phase::Drawn;
                return Ok(());
            }
        }
        err!(GameError::RandomnessExhausted)
    }

    pub fn prize(&self, ticket: &Ticket) -> Result<u64> {
        require!(
            self.phase == Phase::Drawn
                && ticket.status == 2
                && ticket.round_id == self.id
                && ticket.entry == self.winner
                && !ticket.claimed,
            GameError::InvalidWinner
        );
        self.entries
            .checked_mul(ALLOCATION)
            .ok_or_else(|| error!(GameError::Overflow))
    }
}

#[derive(Accounts)]
#[instruction(id: i64)]
pub struct OpenRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(init, payer = payer, space = 8 + Round::INIT_SPACE, seeds = [b"round".as_ref(), &id.to_le_bytes()], bump)]
    pub round: Account<'info, Round>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(id: i64)]
pub struct DelegateRound<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(seeds = [b"game"], bump = game.bump, has_one = admin)]
    pub game: Account<'info, Game>,
    /// CHECK: Deserialize and persist before delegation changes ownership, skipping Anchor exit.
    #[account(mut, del, owner = crate::ID, seeds = [b"round", &id.to_le_bytes()], bump)]
    pub round: UncheckedAccount<'info>,
}

#[vrf]
#[derive(Accounts)]
pub struct RequestWinner<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [b"round", &round.id.to_le_bytes()], bump)]
    pub round: Account<'info, Round>,
    /// CHECK: Only the MagicBlock ephemeral VRF queue.
    #[account(mut, address = ephemeral_vrf_sdk::consts::DEFAULT_EPHEMERAL_QUEUE)]
    pub oracle_queue: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct SelectWinner<'info> {
    #[account(mut, seeds = [b"round", &round.id.to_le_bytes()], bump)]
    pub round: Account<'info, Round>,
}

#[commit]
#[derive(Accounts)]
pub struct PublishWinner<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [b"round", &round.id.to_le_bytes()], bump)]
    pub round: Account<'info, Round>,
}

#[derive(Accounts)]
pub struct ClaimPrize<'info> {
    pub player: Signer<'info>,
    #[account(seeds = [b"game"], bump = game.bump, has_one = lottery, has_one = mint)]
    pub game: Account<'info, Game>,
    #[account(seeds = [b"round", &round.id.to_le_bytes()], bump)]
    pub round: Account<'info, Round>,
    #[account(mut, seeds = [b"ticket", player.key().as_ref(), &ticket.nonce.to_le_bytes()], bump = ticket.bump, has_one = player)]
    pub ticket: Account<'info, Ticket>,
    #[account(mut, token::mint = mint, token::authority = game)]
    pub lottery: Account<'info, TokenAccount>,
    #[account(mut, token::mint = mint, token::authority = player)]
    pub player_tokens: Account<'info, TokenAccount>,
    pub mint: Account<'info, Mint>,
    pub token_program: Program<'info, Token>,
}

#[event]
pub struct WinnerSelected {
    pub round_id: i64,
    pub entry: u64,
    pub randomness: [u8; 32],
}

#[event]
pub struct PrizePaid {
    pub round_id: i64,
    pub player: Pubkey,
    pub amount: u64,
}

impl RequestWinner<'_> {
    pub fn request(&mut self) -> Result<()> {
        let round = &mut self.round;
        require!(round.phase == Phase::Delegated, GameError::InvalidRound);
        round.phase = Phase::Requested;
        let ix = create_request_scoped_randomness_ix(RequestRandomnessParams {
            payer: self.payer.key(),
            oracle_queue: self.oracle_queue.key(),
            callback_program_id: ID,
            callback_discriminator: instruction::SelectWinner::DISCRIMINATOR.to_vec(),
            caller_seed: solana_sha256_hasher::hashv(&[b"orbipull-round-v1", round.key().as_ref()])
                .to_bytes(),
            accounts_metas: Some(vec![SerializableAccountMeta {
                pubkey: round.key(),
                is_signer: false,
                is_writable: true,
            }]),
            ..Default::default()
        });
        self.invoke_signed_vrf(&self.payer.to_account_info(), &ix)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cutoff_waits_for_pending_and_excludes_refunds() {
        let mut round = Round::default();
        assert!(round.freeze(PERIOD).is_err());
        for _ in 0..3 {
            round.register(PERIOD - 1).unwrap();
        }
        assert!(round.register(PERIOD).is_err());
        assert_eq!(round.resolve(true).unwrap(), 0);
        round.resolve(false).unwrap();
        assert!(round.freeze(PERIOD).is_err());
        assert_eq!(round.resolve(true).unwrap(), 1);
        assert!(round.freeze(PERIOD - 1).is_err());
        round.freeze(PERIOD).unwrap();
        assert_eq!(round.entries, 2);
        assert!(round.freeze(PERIOD).is_err());
        assert!(round.resolve(true).is_err());
        assert!(round.select([0; 32]).is_err());
    }

    #[test]
    fn one_winning_entry_and_one_claim_per_round() {
        for seed in 0..=255 {
            let mut round = Round {
                id: 12,
                phase: Phase::Requested,
                entries: 7,
                ..Default::default()
            };
            round.select([seed; 32]).unwrap();
            assert!(round.winner < 7);
            assert!(round.select([1; 32]).is_err());
            assert_eq!(round.randomness, [seed; 32]);
            let mut ticket = Ticket {
                round_id: 12,
                entry: round.winner,
                status: 2,
                ..Default::default()
            };
            assert_eq!(round.prize(&ticket).unwrap(), 1_400_000);
            ticket.entry = (round.winner + 1) % 7;
            assert!(round.prize(&ticket).is_err());
            ticket.entry = round.winner;
            ticket.round_id = 11;
            assert!(round.prize(&ticket).is_err());
            ticket.round_id = 12;
            ticket.status = 3;
            assert!(round.prize(&ticket).is_err());
            ticket.status = 2;
            ticket.claimed = true;
            assert!(round.prize(&ticket).is_err());
        }
    }
}
