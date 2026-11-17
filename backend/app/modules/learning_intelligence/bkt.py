from typing import Dict, Any, Tuple


class BayesianKnowledgeTracing:
    """
    Standard Bayesian Knowledge Tracing (BKT) engine for tracking fine-grained
    student concept mastery over sequential attempts.
    """

    def __init__(
        self,
        p_init: float = 0.10,   # Prior mastery probability P(L_0)
        p_transit: float = 0.15, # Transition probability P(T)
        p_guess: float = 0.20,   # Guess probability P(G)
        p_slip: float = 0.10     # Slip probability P(S)
    ):
        self.p_init = p_init
        self.p_transit = p_transit
        self.p_guess = p_guess
        self.p_slip = p_slip

    def update_mastery(self, current_mastery: float, is_correct: bool) -> float:
        """
        Updates latent concept mastery P(L_t) given an observation (correct/incorrect).
        """
        p_l = max(0.001, min(0.999, current_mastery))
        
        # 1. Posterior calculation
        if is_correct:
            numerator = p_l * (1.0 - self.p_slip)
            denominator = numerator + (1.0 - p_l) * self.p_guess
        else:
            numerator = p_l * self.p_slip
            denominator = numerator + (1.0 - p_l) * (1.0 - self.p_guess)

        p_l_given_obs = numerator / max(denominator, 1e-9)

        # 2. Transition step (learning during the attempt)
        new_mastery = p_l_given_obs + (1.0 - p_l_given_obs) * self.p_transit

        # Bound result in [0.01, 0.99]
        return round(max(0.01, min(0.99, new_mastery)), 4)

    @staticmethod
    def get_mastery_level(mastery_probability: float) -> str:
        """Categorizes mastery probability into educational tiers."""
        if mastery_probability >= 0.75:
            return "Strong"
        elif mastery_probability >= 0.50:
            return "Moderate"
        else:
            return "Weak"


bkt_engine = BayesianKnowledgeTracing()
