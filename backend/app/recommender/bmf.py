"""
bmf.py

Biased Matrix Factorization, υλοποιημένο εκ του μηδενός με NumPy (χωρίς
scikit-learn/surprise/PyTorch), όπως απαιτεί η εκφώνηση (ερώτημα 13).

Μοντέλο:
    r_hat[u, i] = mu + b_u[u] + b_i[i] + P[u] . Q[i]

Εκπαίδευση με Stochastic Gradient Descent πάνω σε observed (user, item,
rating) triples -- ΔΕΝ χτίζεται ποτέ dense user x item matrix.

Mini-batch SGD: αντί να ενημερώνουμε τα βάρη ένα δείγμα τη φορά (Python loop,
πολύ αργό για δεκάδες χιλιάδες interactions), παίρνουμε `batch_size` δείγματα
μαζί και κάνουμε ΤΙΣ ΙΔΙΕΣ ενημερώσεις με πράξεις πινάκων της NumPy. Με
batch_size=1 είναι ακριβώς το κλασικό SGD.
"""

from __future__ import annotations
from typing import Callable, Optional
import numpy as np


class TrainingDivergedError(FloatingPointError):
    """Η εκπαίδευση "εξερράγη": κάποιο βάρος έγινε NaN ή άπειρο (π.χ. πολύ
    μεγάλο lr ή batch_size). Το μοντέλο είναι άχρηστο και δεν πρέπει να
    χρησιμοποιηθεί."""


class BiasedMatrixFactorization:
    def __init__(self, n_users: int, n_items: int, n_factors: int = 20, seed: int = 42):
        rng = np.random.default_rng(seed)
        self.n_users = n_users
        self.n_items = n_items
        self.n_factors = n_factors

        self.mu = 0.0
        self.b_u = np.zeros(n_users, dtype=np.float64)
        self.b_i = np.zeros(n_items, dtype=np.float64)
        # Μικρές τυχαίες αρχικές τιμές (όχι μηδέν, αλλιώς το SGD "κολλάει" σε
        # συμμετρικά P/Q και δεν ξεχωρίζουν ποτέ οι latent διαστάσεις)
        self.P = rng.normal(0.0, 0.1, size=(n_users, n_factors))
        self.Q = rng.normal(0.0, 0.1, size=(n_items, n_factors))

    def predict(self, u: int, i: int) -> float:
        return self.mu + self.b_u[u] + self.b_i[i] + float(self.P[u] @ self.Q[i])

    def predict_all_items(self, u: int) -> np.ndarray:
        """Score όλων των items για έναν χρήστη -- για top-N recommendations."""
        return self.mu + self.b_u[u] + self.b_i + self.Q @ self.P[u]

    def rmse(self, interactions: tuple[np.ndarray, np.ndarray, np.ndarray]) -> float:
        users, items, ratings = interactions
        preds = self.mu + self.b_u[users] + self.b_i[items] + np.sum(
            self.P[users] * self.Q[items], axis=1
        )
        return float(np.sqrt(np.mean((ratings - preds) ** 2)))

    def fit(
        self,
        train_interactions: tuple[np.ndarray, np.ndarray, np.ndarray],
        n_epochs: int = 20,
        lr: float = 0.01,
        reg: float = 0.02,
        reg_bias: float | None = None,
        reg_factors: float | None = None,
        val_interactions: tuple[np.ndarray, np.ndarray, np.ndarray] | None = None,
        seed: int = 42,
        verbose: bool = True,
        patience: int | None = None,
        min_delta: float = 1e-4,
        batch_size: int = 256,
        negative_sampler: Optional[Callable[[np.random.Generator], tuple]] = None,
    ) -> list[dict]:
        """SGD training loop. Επιστρέφει per-epoch ιστορικό (χρήσιμο για
        το γράφημα σύγκλισης loss στην αναφορά σας).

        reg_bias / reg_factors: αν δοθούν, αντικαθιστούν το ενιαίο `reg`
        ξεχωριστά για biases (b_u, b_i) και latent factors (P, Q). Χρήσιμο
        όταν το item bias "κυριαρχεί" έναντι του personalization signal
        (π.χ. σε πολύ sparse datasets) -- ισχυρότερο reg_bias μαζεύει τα
        biases πιο κοντά στο μηδέν, ασθενέστερο reg_factors αφήνει τα P/Q
        περισσότερη ελευθερία να ειδικευτούν ανά χρήστη/item.

        patience: αν δοθεί ΚΑΙ val_interactions, σταματάει νωρίς όταν το
        val_rmse δεν βελτιώνεται (κατά min_delta τουλάχιστον) για
        `patience` συνεχόμενα epochs, και επαναφέρει τα ΚΑΛΥΤΕΡΑ weights
        (όχι τα τελευταία).
        min_delta: ελάχιστη ουσιαστική βελτίωση για να μετρήσει ως
        "πρόοδος" -- χωρίς αυτό, ασήμαντος αριθμητικός θόρυβος στο 4ο-5ο
        δεκαδικό ψηφίο μπορεί να κρατάει το training ζωντανό άσκοπα.

        batch_size: πόσα δείγματα ενημερώνονται μαζί (βλ. docstring του module).
        negative_sampler: αν δοθεί, καλείται σε ΚΑΘΕ epoch και επιστρέφει νέα
        (users, items, ratings) "αρνητικά" δείγματα που προστίθενται στα
        train_interactions. Έτσι το μοντέλο βλέπει διαφορετικά αρνητικά σε κάθε
        epoch αντί να απομνημονεύει ένα σταθερό τυχαίο σύνολο."""
        reg_bias = reg if reg_bias is None else reg_bias
        reg_factors = reg if reg_factors is None else reg_factors

        pos_users, pos_items, pos_ratings = train_interactions
        rng = np.random.default_rng(seed)

        def epoch_data():
            if negative_sampler is None:
                return pos_users, pos_items, pos_ratings
            nu, ni, nr = negative_sampler(rng)
            return (
                np.concatenate([pos_users, nu]),
                np.concatenate([pos_items, ni]),
                np.concatenate([pos_ratings, nr]),
            )

        users, items, ratings = epoch_data()
        self.mu = float(ratings.mean())
        history = []

        best_val_rmse = float("inf")
        best_state = None
        epochs_without_improvement = 0

        for epoch in range(1, n_epochs + 1):
            if epoch > 1:
                users, items, ratings = epoch_data()
            n = len(ratings)
            perm = rng.permutation(n)
            sq_err_sum = 0.0

            for start in range(0, n, batch_size):
                idx = perm[start:start + batch_size]
                u, i, r = users[idx], items[idx], ratings[idx]

                p_u = self.P[u]          # (batch, k) -- αντίγραφα, όχι views
                q_i = self.Q[i]
                pred = self.mu + self.b_u[u] + self.b_i[i] + np.sum(p_u * q_i, axis=1)
                err = r - pred
                sq_err_sum += float(err @ err)

                # Ίδιες SGD ενημερώσεις με το κλασικό SGD, για όλο το batch.
                # np.add.at (αντί για +=) ώστε αν ο ίδιος user/item εμφανίζεται
                # πολλές φορές στο batch, να αθροίζονται ΟΛΕΣ οι ενημερώσεις του.
                np.add.at(self.b_u, u, lr * (err - reg_bias * self.b_u[u]))
                np.add.at(self.b_i, i, lr * (err - reg_bias * self.b_i[i]))
                np.add.at(self.P, u, lr * (err[:, None] * q_i - reg_factors * p_u))
                np.add.at(self.Q, i, lr * (err[:, None] * p_u - reg_factors * q_i))

            train_rmse = float(np.sqrt(sq_err_sum / n))

            # Δικλείδα ασφαλείας: αν τα βήματα του SGD βγουν πολύ μεγάλα, τα
            # βάρη μεγαλώνουν ανεξέλεγκτα μέχρι να γίνουν άπειρο και μετά NaN,
            # οπότε ΟΛΑ τα scores γίνονται NaN και οι προτάσεις άσχετες, χωρίς
            # κανένα error. Σταματάμε αμέσως ώστε ο καλών να κρατήσει το
            # προηγούμενο (σωστό) μοντέλο.
            if not self._is_finite():
                raise TrainingDivergedError(
                    f"BMF training diverged at epoch {epoch} (NaN/inf weights); "
                    f"try a smaller lr or batch_size"
                )

            entry = {"epoch": epoch, "train_rmse": train_rmse}

            if val_interactions is not None:
                entry["val_rmse"] = self.rmse(val_interactions)

            history.append(entry)
            if verbose:
                msg = f"epoch {epoch:3d}  train_rmse={train_rmse:.4f}"
                if "val_rmse" in entry:
                    msg += f"  val_rmse={entry['val_rmse']:.4f}"
                print(msg)

            if patience is not None and val_interactions is not None:
                if entry["val_rmse"] < best_val_rmse - min_delta:
                    best_val_rmse = entry["val_rmse"]
                    epochs_without_improvement = 0
                    best_state = (
                        self.mu, self.b_u.copy(), self.b_i.copy(),
                        self.P.copy(), self.Q.copy(),
                    )
                else:
                    # Ακόμα κι αν δεν μετράει ως "ουσιαστική" βελτίωση,
                    # κρατάμε το state αν είναι έστω ελαφρώς καλύτερο --
                    # δεν θέλουμε να χάσουμε ένα γνησίως καλύτερο epoch.
                    if entry["val_rmse"] < best_val_rmse:
                        best_val_rmse = entry["val_rmse"]
                        best_state = (
                            self.mu, self.b_u.copy(), self.b_i.copy(),
                            self.P.copy(), self.Q.copy(),
                        )
                    epochs_without_improvement += 1
                    if epochs_without_improvement >= patience:
                        if verbose:
                            print(
                                f"Early stopping at epoch {epoch} "
                                f"(best val_rmse={best_val_rmse:.4f})"
                            )
                        break

        if best_state is not None:
            self.mu, self.b_u, self.b_i, self.P, self.Q = best_state

        return history

    def _is_finite(self) -> bool:
        return bool(
            np.isfinite(self.mu)
            and np.isfinite(self.b_u).all() and np.isfinite(self.b_i).all()
            and np.isfinite(self.P).all() and np.isfinite(self.Q).all()
        )

    def save(self, path: str, **extra_arrays) -> None:
        np.savez(
            path,
            mu=self.mu,
            b_u=self.b_u,
            b_i=self.b_i,
            P=self.P,
            Q=self.Q,
            **extra_arrays,
        )

    @classmethod
    def load(cls, path: str) -> "BiasedMatrixFactorization":
        data = np.load(path, allow_pickle=True)
        n_users, n_factors = data["P"].shape
        n_items = data["Q"].shape[0]
        model = cls(n_users, n_items, n_factors)
        model.mu = float(data["mu"])
        model.b_u = data["b_u"]
        model.b_i = data["b_i"]
        model.P = data["P"]
        model.Q = data["Q"]
        return model