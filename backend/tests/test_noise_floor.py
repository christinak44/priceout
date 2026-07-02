from datetime import UTC, datetime, timedelta

import pytest

from domain.services.noise_floor import NoiseFloorService, PriceObservation


def obs(price: float, minutes_ago: float) -> PriceObservation:
    return PriceObservation(
        price=price,
        reported_at=datetime.now(UTC) - timedelta(minutes=minutes_ago),
    )


class TestNoiseFloorService:
    def setup_method(self) -> None:
        self.svc = NoiseFloorService(window_minutes=30, signal_threshold_pct=10.0)

    def test_empty_no_signal(self) -> None:
        result = self.svc.analyze([])
        assert result.is_signal is False
        assert result.max_within_window_spread_pct is None

    def test_single_observation_no_signal(self) -> None:
        result = self.svc.analyze([obs(100.0, 5)])
        assert result.is_signal is False
        assert result.max_within_window_spread_pct is None

    def test_identical_prices_no_signal(self) -> None:
        result = self.svc.analyze([obs(100.0, 10), obs(100.0, 5)])
        assert result.is_signal is False
        assert result.max_within_window_spread_pct == pytest.approx(0.0)

    def test_small_spread_within_window_no_signal(self) -> None:
        # 5% spread — under 10% threshold
        result = self.svc.analyze([obs(100.0, 10), obs(105.0, 5)])
        assert result.is_signal is False

    def test_large_spread_within_window_is_signal(self) -> None:
        # 20% spread — above 10% threshold
        result = self.svc.analyze([obs(100.0, 10), obs(120.0, 5)])
        assert result.is_signal is True
        assert result.max_within_window_spread_pct == pytest.approx(20.0)

    def test_spread_outside_window_is_not_signal(self) -> None:
        # 65 minutes apart — different windows, not a signal
        result = self.svc.analyze([obs(100.0, 65), obs(120.0, 2)])
        assert result.is_signal is False

    def test_spread_uses_min_as_denominator(self) -> None:
        # spread = (100 - 80) / 80 * 100 = 25%
        result = self.svc.analyze([obs(80.0, 10), obs(100.0, 5)])
        assert result.max_within_window_spread_pct == pytest.approx(25.0)

    def test_multiple_windows_uses_max_spread(self) -> None:
        # Window A (mins 50-25 ago): 5% spread — below threshold
        # Window B (mins 20-5 ago): 20% spread — above threshold
        observations = [
            obs(100.0, 50),
            obs(105.0, 40),
            obs(100.0, 20),
            obs(120.0, 10),
        ]
        result = self.svc.analyze(observations)
        assert result.is_signal is True
        assert result.max_within_window_spread_pct == pytest.approx(20.0)

    def test_windows_with_data_count(self) -> None:
        # Two overlapping windows both contain 2+ reports
        result = self.svc.analyze([obs(100.0, 10), obs(120.0, 5)])
        assert result.windows_with_data >= 1

    def test_threshold_boundary_exact_is_not_signal(self) -> None:
        # Exactly 10.0% — not strictly above threshold
        result = self.svc.analyze([obs(100.0, 10), obs(110.0, 5)])
        assert result.is_signal is False

    def test_threshold_boundary_just_above_is_signal(self) -> None:
        result = self.svc.analyze([obs(100.0, 10), obs(111.0, 5)])
        assert result.is_signal is True
