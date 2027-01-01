## ADDED Requirements

### Requirement: Spread Damage Toggle
The system SHALL treat every battle as a double battle: moves that hit multiple targets hit two by default, and a "Spread moves" toggle between "1 target" and "2 targets" covers the turns when one is left.

#### Scenario: Default
- **WHEN** the user has not used the toggle
- **THEN** the system SHALL apply a 0.75x multiplier to the damage of moves that hit multiple targets.

#### Scenario: One target left
- **WHEN** the user selects "1 target"
- **THEN** the system SHALL calculate those moves at full power
- **AND** moves that always hit one target, and the strength of screens, SHALL NOT change.

### Requirement: Spread Damage Multiplier
The system SHALL apply a 0.75x multiplier to the damage calculation of moves that hit multiple targets while "2 targets" is active.

#### Scenario: Calculating damage for Rock Slide
- **WHEN** the Attacker uses "Rock Slide" and "2 targets" is active
- **THEN** the system SHALL reduce the calculated damage by 25%.

#### Scenario: Calculating damage for Dragon Darts
- **WHEN** the Attacker uses "Dragon Darts" and "2 targets" is active
- **THEN** the system SHALL count one of its two hits, as each opponent takes one.
