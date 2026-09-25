    """
bmf.py

Biased Matrix Factorization, υλοποιημένο εκ του μηδενός με NumPy (χωρίς
scikit-learn/surprise/PyTorch), όπως απαιτεί η εκφώνηση (ερώτημα 13).

Μοντέλο:
    r_hat[u, i] = mu + b_u[u] + b_i[i] + P[u] . Q[i]

Εκπαίδευση με Stochastic Gradient Descent πάνω σε observed (user, item,
rating) triples -- ΔΕΝ χτίζεται ποτέ dense user x item matrix.
"""

from __future__ import annotations
import numpy as np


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
        δεκαδικό ψηφίο μπορεί να κρατάει το training ζωντανό άσκοπα."""
        reg_bias = reg if reg_bias is None else reg_bias
        reg_factors = reg if reg_factors is None else reg_factors

        users, items, ratings = train_interactions
        self.mu = float(ratings.mean())

        n = len(ratings)
        rng = np.random.default_rng(seed)
        history = []

        best_val_rmse = float("inf")
        best_state = None
        epochs_without_improvement = 0

        for epoch in range(1, n_epochs + 1):
            perm = rng.permutation(n)
            sq_err_sum = 0.0

            for idx in perm:
                u, i, r = int(users[idx]), int(items[idx]), ratings[idx]

                pred = self.mu + self.b_u[u] + self.b_i[i] + self.P[u] @ self.Q[i]
                err = r - pred
                sq_err_sum += err ** 2

                # SGD updates με (πιθανώς ασύμμετρο) L2 regularization
                b_u_old = self.b_u[u]
                self.b_u[u] += lr * (err - reg_bias * b_u_old)
                self.b_i[i] += lr * (err - reg_bias * self.b_i[i])

                p_u_old = self.P[u].copy()
                self.P[u] += lr * (err * self.Q[i] - reg_factors * p_u_old)
                self.Q[i] += lr * (err * p_u_old - reg_factors * self.Q[i])

            train_rmse = float(np.sqrt(sq_err_sum / n))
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