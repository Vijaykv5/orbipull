# Orbipull distribution proposal

This document describes a future paid roll. The live demo takes no USDC and pays no USDC. It currently chooses one of three cosmetic prizes with equal probability. The app labels the four tiers and return ranges as planned until the contract, payment flow, and independent verification are ready.

## Tier selection and random player return

A 1 USDC roll first selects a tier using the target probabilities below. Within that tier, it selects an integer cent amount uniformly across the inclusive range. Every paid roll returns at least 0.40 USDC and at most 0.95 USDC.

| Tier | Target probability | Random player return | Mean return within tier |
| --- | ---: | ---: | ---: |
| Spark | 70% | 0.40–0.49 USDC | 0.445 USDC |
| Orbit | 20% | 0.50–0.64 USDC | 0.570 USDC |
| Nova | 8% | 0.65–0.79 USDC | 0.720 USDC |
| Eclipse | 2% | 0.80–0.95 USDC | 0.875 USDC |

Each cent amount in a chosen tier has equal conditional probability. The 70/20/8/2 odds are tier odds, not the odds of a specific cent amount. The expected player return is

`0.70 × 0.445 + 0.20 × 0.570 + 0.08 × 0.720 + 0.02 × 0.875 = 0.5006 USDC`.

That is a **50.06% expected return** on a 1 USDC roll. It is an average across many rolls. Every return is lower than the 1 USDC price, so the player's net result on any individual roll is a loss of 0.05–0.60 USDC. Describe the 0.95 USDC figure as a maximum **return**, not a profit or gain.

## Accounting for each 1 USDC roll

| Destination | Amount |
| --- | ---: |
| Lottery pool | 0.20 USDC |
| Owner wallet | 0.20 USDC |
| Player return | Random amount from the selected tier |
| Reserve change | `0.60 − player return` USDC |

The expected reserve increase is `0.60 − 0.5006 = 0.0994 USDC` per roll, before transaction fees and operating costs. Spark adds 0.11–0.20 USDC to reserves. Orbit changes reserves by −0.04 to +0.10 USDC. Nova consumes 0.05–0.19 USDC. Eclipse consumes 0.20–0.35 USDC.

A 0.95 USDC return plus 0.20 USDC for the lottery and 0.20 USDC for the owner totals 1.35 USDC. The extra 0.35 USDC must be available in a pre-funded reserve. Long-run expected surplus is not enough to guarantee the next payout. The future contract must refuse new paid rolls or pause when it cannot cover the maximum return and fixed allocations after fees.

## Future implementation requirements

Use integer USDC base units for transfers. For the proposed cent ranges, choose a tier with a verifiable random source, then choose a uniform cent value in its inclusive range without modulo bias. Record the paid amount, odds version, random proof, selected tier, return, lottery allocation, owner allocation, reserve movement, wallet addresses, and transaction signature. Settle all promised transfers atomically or provide an explicit refund path. Publish the effective odds and return ranges before purchase and keep them identical to the deployed contract.

The existing 48-hour draw is wallet-specific and awards no USDC. A shared funded lottery and payout rules need a separate design. Review the final paid game in each market where it will be available before launching.
