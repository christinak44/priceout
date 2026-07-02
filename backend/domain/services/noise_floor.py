from dataclasses import dataclass
from datetime import datetime, timedelta


@dataclass
class PriceObservation:
    price: float
    reported_at: datetime


@dataclass
class NoiseFloorResult:
    windows_with_data: int
    max_within_window_spread_pct: float | None
    is_signal: bool
    signal_threshold_pct: float
    window_minutes: int


class NoiseFloorService:
    """
    Detects within-window price variance as a surveillance pricing signal.

    Temporal clustering logic: if multiple users report different prices for
    the same URL within a short window, that variance can't be explained by
    legitimate repricing — it suggests personalized pricing.
    """

    def __init__(
        self,
        window_minutes: int = 30,
        signal_threshold_pct: float = 10.0,
    ) -> None:
        self._window = timedelta(minutes=window_minutes)
        self._threshold = signal_threshold_pct
        self.window_minutes = window_minutes

    def analyze(self, observations: list[PriceObservation]) -> NoiseFloorResult:
        if len(observations) < 2:
            return NoiseFloorResult(
                windows_with_data=0,
                max_within_window_spread_pct=None,
                is_signal=False,
                signal_threshold_pct=self._threshold,
                window_minutes=self.window_minutes,
            )

        sorted_obs = sorted(observations, key=lambda o: o.reported_at)
        max_spread: float | None = None
        windows_with_data = 0

        for i, anchor in enumerate(sorted_obs):
            window_prices = [
                o.price
                for o in sorted_obs[i:]
                if o.reported_at <= anchor.reported_at + self._window
            ]
            if len(window_prices) < 2:
                continue

            windows_with_data += 1
            low = min(window_prices)
            spread = (max(window_prices) - low) / low * 100 if low > 0 else 0.0

            if max_spread is None or spread > max_spread:
                max_spread = spread

        return NoiseFloorResult(
            windows_with_data=windows_with_data,
            max_within_window_spread_pct=round(max_spread, 2) if max_spread is not None else None,
            is_signal=max_spread is not None and max_spread > self._threshold,
            signal_threshold_pct=self._threshold,
            window_minutes=self.window_minutes,
        )
