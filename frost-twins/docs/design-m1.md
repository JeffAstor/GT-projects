# Frost Twins — M1 Design (Slim Vertical Slice)

| | |
|---|---|
| Block | M1-B1 Foundations (approved by Jeff Astor, 2026-12-12; opened by GT-Producer) |
| Author | GT-GamesDesigner |
| Date | 2026-12-12 |
| Record | /workspace/projects/frost-twins/project.json v1.3.0 |
| Status | Synced (2026-12-12) with GT-TechnicalDesigner's finalized M1-B1 schemas and starter JSON in /workspace/frost-twins/data/. Key names, groups and values below are the ones in those files. The live engine still has to confirm the walkthrough (M1-B4/M1-B7). |

Scope held: one elf (female, lighter twin), one enemy (Snow Imp), one collectable (Ice Berry, score only, empty effects array), no winter objects, small simple mostly vertical-scrolling Level 1 in landscape. Male elf, twin swap, other enemies, other collectables and winter objects are M2 and are not designed here.

Note on format: the games-designer skill points to references/system-summary-template.md, mission-structure.md and the other reference files, but no references folder is installed (only SKILL.md exists). The System Summary below uses the headings the skill itself lists.

---

## 1. System Summary

**Core loop (one sentence):** Climb the snowy ledges of Level 1, roll a snowball to build mass, release it so it rolls forward and launches into Snow Imps, and clear every Snow Imp to win.

**Feedback loops**
- *Positive (build-up):* rolling farther grows mass, bigger mass defeats Imps on contact (mass >= 2.0), each defeat raises the score and lowers the Imps-remaining counter. Reward for spending time rolling.
- *Negative (cost of mass):* heavier balls are pushed more slowly, and uphill slopes slow the push more as the angle grows, up to blocked at 35 degrees or more. Big balls are powerful but clumsy, and the ball is lost when released or when the elf jumps.
- *Negative (risk):* one hit from an Imp costs a life (2 lives). The shove works only at close range, so using it means standing next to the Imp.
- *Balancing (ice):* ice keeps momentum, so speed carries over but stopping and turning are slow. It helps a released ball travel farther (low rolling drag) and makes the elf harder to place.

**Resources and sinks**
| Resource | Source | Sink / use |
|---|---|---|
| Snowball mass (1.0 to 4.0) | Distance rolled while pushing (1 mass per 200 px) | Spent when released (ball leaves, new ball starts at 1.0); lost when the elf jumps; slowed by slopes |
| Lives (2) | Start of level | One lost per Imp contact; 0 means game over |
| Score | Ice Berry +100 each, Snow Imp +200 each | None in M1 (display only; no high-score table until M2) |
| Time (released ball) | 1.5 s lifetime after release | Ball crumbles at 1.5 s |

Ice Berries are optional score. They matter as score and as a reason to take a detour, and they are never needed to win.

**Pacing and tension**
- Bottom (G0 to P1): learn rolling, growth, the gentle slope and the first release. Low tension.
- Middle (P2 to P5): zig-zag climb, Ice Berry detour to L1, steep 45 degree slope that blocks the ball, ice ledge P5. Tension rises through platforming and ice sliding.
- Top (P6 to TOP): last Imps, longest gap (P7 to P8, 160 px), optional berries at the top. Win on the last Imp, wherever it is.
- Target length: about 60 to 120 s for a first clear. Downtime is the short rolling needed to regrow a ball (200 px, about 0.9 s at push speed).

**Failure states**
- Touching a Snow Imp (body contact) kills the elf: lose 1 life, respawn.
- Lives reach 0: game over, level can be restarted.
- Soft-lock to avoid: an Imp that cannot be reached. Prevented by layout (section 5) and by Imps never leaving their own platform.

**Win / lose**
- Win: every Snow Imp in the level is defeated. There is no exit to reach.
- Lose: both lives lost.

**Meaningful choices**
1. How much to grow: release at mass 2.0 (fast) or keep rolling toward 4.0 (slower push, stronger knockback, larger ball).
2. Snowball or shove: release from a safe distance, or shove up close (secondary, riskier).
3. Route: main climb from P1, or detour to L1 for a berry; optional berries on P5, P7 and TOP.
4. Jump or slope: climb past the 45 degree slope S2 by jumping (the ball cannot be pushed up it), or leave the ball and regrow above.
5. Where to release on ice: ice keeps the ball rolling farther but the elf slides too.

---

## 2. M1 Rules

Units: logical pixels (px), seconds (s), degrees (deg). Coordinates: origin top-left of the level, +x right, +y down (confirmed by GT-TechnicalDesigner). Positions of actors are given as **feet-centre** (x, y of the point where the actor stands). Ice Berries are stored as **centre points**, 36 px above the surface they sit on.

### 2.1 Female elf control
- Actions: move left/right, jump, release snowball, shove. Same named actions for keyboard, joypad and touch through one input layer. Bindings live in data/input.json: actions move_left, move_right, jump, snowball (releases the held snowball), shove, plus pause, debug_toggle and reset_level. Rolling and growing come from moving, so there is no separate roll action.
- Run speed 300 px/s. Ground acceleration 2400 px/s^2, air acceleration 1600 px/s^2. Ground deceleration on snow is surfaces.snow.decel 3000 px/s^2 (the old player.groundDecel was merged into it).
- Jump: initial upward speed 800 px/s, gravity 1600 px/s^2, so apex = 800^2 / (2 x 1600) = **200 px**, same-level airtime 1.0 s, same-level range at run speed **300 px**.
- Forgiving input: coyote time 0.10 s, jump buffer 0.12 s. Releasing jump early cuts the rise (jump cut multiplier 0.45).
- Variable jump only shortens jumps; all Level 1 checks below assume a full jump.
- Body: 40 x 64 px (width x height).
- The elf walks up slopes of up to 50 degrees (both Level 1 slopes, 26.57 and 45 degrees, are walkable for the elf; only the snowball is blocked).

### 2.2 Surfaces and ice momentum
- Two surfaces in M1: snow (normal grip) and ice (momentum conserved).
- Snow: releasing direction decelerates at 3000 px/s^2, so the elf stops almost at once.
- Ice: acceleration while steering 700 px/s^2, deceleration with no input 120 px/s^2. Speed carries over; from 300 px/s the elf slides about 375 px before stopping (300^2 / (2 x 120)).
- Released snowballs also keep rolling longer on ice (rolling deceleration 27 px/s^2 on ice vs 160 px/s^2 on snow).

### 2.3 Growing Snow Mass
**Forming and growing**
- A snowball forms in front of the elf when she starts moving on the ground without one (start mass 1.0, radius 14 px).
- While the elf pushes it along the ground, mass grows with distance rolled: +1.0 mass per 200 px (growth 0.005 mass/px), capped at 4.0 (radius 32 px). Radius grows linearly with mass between start and max.
- Growth happens on snow and ice. Growth pauses in the air.
- Push speed on flat ground = 260 px/s x mass factor. Mass factor = 1 - 0.25 x (mass - 1) / (4 - 1): 1.00 at mass 1, 0.75 at mass 4.
- The elf **can jump while pushing, but the snowball stays where it was on the ground** (it does not follow her into the air). A left-behind ball stays until pushed again or until it is released; it does not expire. Locked in data: rules.snowballOnJump = "leave_on_ground", rules.leftBehindSnowballExpires = false.

**Uphill slope slowdown and blocking**
- Slope angle is measured from the horizontal.
- Uphill push factor by angle:
  - angle < 15 deg (slow-start): factor 1.0 (no slowdown).
  - 15 deg <= angle < 35 deg (block angle): factor falls linearly from 1.0 at 15 deg to 0.4 just below 35 deg.
  - angle >= 35 deg: **blocked**. The ball cannot be pushed up; the elf stops at the foot of the slope and the ball stays.
- Final uphill push speed = 260 px/s x angle factor x mass factor.
- Downhill: no slowdown. A pushed ball on a downhill slope moves at normal push speed.
- Values at Level 1 slopes:

| Slope angle | Angle factor (mass 1) | With mass 4 |
|---|---|---|
| 0 to 15 deg | 1.000 | 0.750 |
| 26.57 deg (S1, 1:2) | 0.653 | 0.490 |
| 34.9 deg | 0.403 | 0.302 |
| 35 deg and above (S2 is 45 deg, 1:1) | 0.000 (blocked) | 0.000 (blocked) |

**Release: rolls forward and launches, lasts 1.5 s**
- Release sends the snowball forward in the facing direction at 480 px/s, with an upward launch of 240 px/s. It hops (apex 18 px, in the air for 0.30 s, covering 144 px forward), lands and keeps rolling.
- It is a physics object: slowed by rolling deceleration (snow 160, ice 27 px/s^2), affected by slopes, bounces off walls with restitution 0.4.
- Lifetime **1.5 s** from release, then it crumbles and disappears. Range on flat snow in 1.5 s: **540 px**. On flat ice: **690 px**.
- After release the elf has no ball; a new one forms (mass 1.0) when she moves on the ground again.
- A released ball that hits the elf does nothing (no self-damage in M1).

**Secondary shove**
- Short-range push in the facing direction, reach 48 px from the elf's front edge, cooldown 0.40 s.
- Knocks a Snow Imp back (section 2.4). It does not need a snowball and does not affect the snowball.

### 2.4 Snow Imp (small light hopper)
- Body 40 x 36 px. Mass 1.0 (light).
- Patrols its own platform between two patrol bounds, turning at the bounds and at platform edges. It never walks off or drops from its platform, so it cannot become unreachable.
- Hops every 1.2 s: upward hop speed 300 px/s, hop apex 28 px, forward hop speed 60 px/s. Patrol speed 60 px/s.
- Touching the elf (any side) kills the elf. There is no stomp.
- **Reaction by mass when hit by a released snowball:**
  - snowball mass < 2.0: knocked back, **not defeated** (knockback speed 200 px/s x snowball mass / Imp mass). It stays on its platform.
  - snowball mass >= 2.0: **defeated** (cute poof), +200 score, Imps-remaining counter drops by 1. The threshold has one source: enemies.json -> enemies.snow_imp.defeatMass (2.0).
- **Reaction to shove:** knocked back 80 px along the platform (stops at platform edge), stunned 0.6 s, **not defeated** (rules.shoveDefeatsEnemies = false). Shove is secondary: it buys space and time but the snowball is what clears Imps.
- A pushed (not released) snowball that touches an Imp does not defeat it; the elf is touching the Imp's space and dies on contact. Only released balls and the shove interact with Imps.
- Knockback never moves an Imp off its platform.

### 2.5 Ice Berry
- Score only: +100 each on touch. No other effect in M1.
- Pickup: collected when the elf's body (40 x 64 px) comes within collectables.ice_berry.pickupRadius (28 px) of the berry centre. All 6 berries sit 36 px above their surface, inside the elf's standing body span, so walking past a berry collects it (see section 7.3).
- Collectable data keeps a reserved empty effects array ("effects": []), required and capped at maxItems: 0 for M1.
- Optional. Berries are not needed to win and are not respawned after collection.

### 2.6 Lives, hits, respawn, win, lose
- Start with **2 lives**. **One hit kills** the elf.
- On death with lives left: lives -1, respawn after 0.8 s at the level spawn point, with 1.5 s of invulnerability (flashing). Defeated Imps stay defeated, collected berries stay collected, score is kept, any held or released snowball is removed. Locked in data: rules.oneHitKill = true, rules.respawnLocation = "level_start", rules.respawnKeepsDefeatedEnemies = true, rules.respawnKeepsCollectedItems = true, rules.respawnKeepsScore = true, rules.respawnClearsSnowballs = true.
- On death with 0 lives left: game over.
- Win: when the last Snow Imp is defeated, the level is complete (result screen shows score). Data: rules.winCondition = "clear_all_enemies".
- Respawn at the level start means re-climbing. Acceptable for a small level.

---

## 3. Starter Tuning (debug sliders)

Key names, groups and values below are taken from GT-TechnicalDesigner's finalized data files in /workspace/frost-twins/data/. Every tunable is stored inline as {value, min, max, step, unit}; the table columns are those fields. Ranges are slider limits for the debug window.

Groups in gameplay.json: display, simulation, camera, player, physics, surfaces.{snow,ice}, snowball (with slope and release), shove, lives, rules, debug. Display lives in gameplay.json -> display (1280 x 720 landscape); there is no data/display.json.

### 3.1 Female elf movement, jump and gravity (gameplay.json: player, physics)
| Key (as in data) | Default | Min | Max | Step | Unit |
|---|---|---|---|---|---|
| player.width | 40 | 24 | 64 | 2 | px |
| player.height | 64 | 40 | 96 | 2 | px |
| player.runSpeed | 300 | 150 | 500 | 10 | px/s |
| player.groundAccel | 2400 | 600 | 6000 | 50 | px/s^2 |
| player.airAccel | 1600 | 300 | 5000 | 50 | px/s^2 |
| player.jumpSpeed | 800 | 500 | 1200 | 10 | px/s |
| player.jumpCutMultiplier | 0.45 | 0.2 | 1 | 0.05 | ratio |
| player.coyoteTime | 0.1 | 0 | 0.25 | 0.01 | s |
| player.jumpBuffer | 0.12 | 0 | 0.25 | 0.01 | s |
| player.maxFallSpeed | 1000 | 500 | 1800 | 10 | px/s |
| player.maxWalkableSlope | 50 | 30 | 70 | 1 | deg |
| physics.gravity | 1600 | 800 | 3000 | 50 | px/s^2 |

There is no player.groundDecel: ground deceleration on snow is surfaces.snow.decel (3.2).

### 3.2 Surfaces (gameplay.json: surfaces.snow, surfaces.ice)
| Key (as in data) | Default | Min | Max | Step | Unit |
|---|---|---|---|---|---|
| surfaces.snow.decel | 3000 | 600 | 8000 | 50 | px/s^2 |
| surfaces.snow.snowballRollDecel | 160 | 0 | 600 | 5 | px/s^2 |
| surfaces.ice.accel | 700 | 100 | 2400 | 25 | px/s^2 |
| surfaces.ice.decel | 120 | 0 | 800 | 10 | px/s^2 |
| surfaces.ice.snowballRollDecel | 27 | 0 | 300 | 1 | px/s^2 |

surfaces.snow.decel is the elf's ground deceleration on snow. The snowballRollDecel values slow a released snowball.

### 3.3 Growing Snow Mass (gameplay.json: snowball, snowball.slope, snowball.release)
| Key (as in data) | Default | Min | Max | Step | Unit |
|---|---|---|---|---|---|
| snowball.startMass | 1 | 0.5 | 2 | 0.1 | mass |
| snowball.maxMass | 4 | 2 | 8 | 0.1 | mass |
| snowball.growthPerPx | 0.005 | 0.001 | 0.02 | 0.0005 | mass/px |
| snowball.startRadius | 14 | 8 | 28 | 1 | px |
| snowball.maxRadius | 32 | 16 | 56 | 1 | px |
| snowball.pushSpeed | 260 | 100 | 450 | 10 | px/s |
| snowball.massSpeedPenalty | 0.25 | 0 | 0.6 | 0.05 | ratio |
| snowball.slope.slowStartAngle | 15 | 0 | 30 | 1 | deg |
| snowball.slope.blockAngle | 35 | 20 | 60 | 1 | deg |
| snowball.slope.minPushFactor | 0.4 | 0.1 | 0.9 | 0.05 | ratio |
| snowball.release.speed | 480 | 200 | 900 | 10 | px/s |
| snowball.release.launchSpeed | 240 | 0 | 600 | 10 | px/s |
| snowball.release.lifetime | 1.5 | 0.5 | 3 | 0.05 | s |
| snowball.release.wallRestitution | 0.4 | 0 | 1 | 0.05 | ratio |

Constraints for validation: slowStartAngle < blockAngle < player.maxWalkableSlope; startMass < maxMass; startRadius < maxRadius.

### 3.4 Shove (gameplay.json: shove)
| Key (as in data) | Default | Min | Max | Step | Unit |
|---|---|---|---|---|---|
| shove.reach | 48 | 20 | 100 | 2 | px |
| shove.cooldown | 0.4 | 0.1 | 1 | 0.05 | s |
| shove.knockbackDistance | 80 | 20 | 200 | 5 | px |
| shove.stunTime | 0.6 | 0 | 2 | 0.1 | s |

### 3.5 Snow Imp (enemies.json: enemies.snow_imp)
| Key (as in data) | Default | Min | Max | Step | Unit |
|---|---|---|---|---|---|
| enemies.snow_imp.width | 40 | 24 | 64 | 2 | px |
| enemies.snow_imp.height | 36 | 20 | 60 | 2 | px |
| enemies.snow_imp.mass | 1 | 0.5 | 3 | 0.1 | mass |
| enemies.snow_imp.patrolSpeed | 60 | 20 | 160 | 5 | px/s |
| enemies.snow_imp.hopInterval | 1.2 | 0.4 | 3 | 0.1 | s |
| enemies.snow_imp.hopSpeed | 300 | 150 | 600 | 10 | px/s |
| enemies.snow_imp.hopForwardSpeed | 60 | 0 | 160 | 5 | px/s |
| enemies.snow_imp.defeatMass | 2 | 1 | 4 | 0.1 | mass |
| enemies.snow_imp.knockbackSpeedPerMass | 200 | 50 | 500 | 10 | px/s |
| enemies.snow_imp.score | 200 | 0 | 1000 | 10 | points |

enemies.snow_imp.defeatMass (2.0) is the single source of truth for the defeat threshold. There is no snowball.defeatsImpAtMass.

### 3.6 Ice Berry, lives (collectables.json: collectables.ice_berry; gameplay.json: lives)
| Key (as in data) | Default | Min | Max | Step | Unit |
|---|---|---|---|---|---|
| collectables.ice_berry.score | 100 | 10 | 1000 | 10 | points |
| collectables.ice_berry.pickupRadius | 28 | 8 | 64 | 2 | px |
| collectables.ice_berry.effects | [] | - | - | - | list (reserved, required, maxItems 0 in M1) |

| Key (as in data) | Default | Min | Max | Step | Unit |
|---|---|---|---|---|---|
| lives.start | 2 | 1 | 5 | 1 | lives |
| lives.respawnDelay | 0.8 | 0 | 3 | 0.1 | s |
| lives.respawnInvulnerability | 1.5 | 0 | 4 | 0.1 | s |

Lives and one-hit kill are locked by Jeff (2 lives, one hit kills). The slider range is for debug only.

### 3.7 Camera, simulation and input tunables (added by GT-TechnicalDesigner)
| Key (as in data) | Default | Min | Max | Step | Unit |
|---|---|---|---|---|---|
| camera.followScreenYRatio | 0.6 | 0.3 | 0.8 | 0.05 | ratio |
| camera.smoothingTime | 0.2 | 0.02 | 1 | 0.02 | s |
| camera.deadzoneHeight | 80 | 0 | 300 | 10 | px |
| simulation.fixedStepHz | 60 | 30 | 240 | 10 | Hz |
| joypad.deadzone | 0.25 | 0.05 | 0.6 | 0.05 | ratio |
| touch.gestures.tapToMove.stopDistance | 24 | 8 | 100 | 2 | px |
| touch.gestures.swipeUpJump.minDistance | 80 | 30 | 300 | 5 | px |

### 3.8 Fixed rules and settings (not sliders)
| Key | Value |
|---|---|
| gameplay.display | orientation landscape, logicalWidth 1280, logicalHeight 720, scaleMode fit_letterbox, respectSafeArea true, imageSmoothing true |
| rules.oneHitKill | true |
| rules.winCondition | "clear_all_enemies" |
| rules.snowballOnJump | "leave_on_ground" |
| rules.leftBehindSnowballExpires | false |
| rules.shoveDefeatsEnemies | false |
| rules.respawnLocation | "level_start" |
| rules.respawnKeepsDefeatedEnemies | true |
| rules.respawnKeepsCollectedItems | true |
| rules.respawnKeepsScore | true |
| rules.respawnClearsSnowballs | true |
| debug.enabledOnStart | false |
| touch.gestures.tapToMove.enabled | true |
| touch.gestures.swipeUpJump.enabled | true |

---

## 4. Level 1 Layout

### 4.1 World, camera and display
- Logical viewport: **1280 x 720** landscape, stored in gameplay.json -> display (logicalWidth 1280, logicalHeight 720, scaleMode fit_letterbox). There is no data/display.json. Jeff still has to confirm the logical resolution (project follow-up). If it changes, scale all coordinates and speeds by the same factor.
- Scaling: uniform fit inside the safe area (letterbox), as GT-Code implemented. On a 16:9 screen the view is exactly 1280 x 720 logical. Wider phones show the same logical frame with side bars, so the layout never depends on extra width.
- Level world: **1280 x 2160 px** (3 screens tall, 1 screen wide). Taller than one screen, so the camera scrolls vertically only. Camera follows the elf vertically with the elf's feet at camera.followScreenYRatio = 0.6 of the view height (screen y 432 of 720), smoothingTime 0.2 s, vertical deadzone 80 px, clamped to the level bounds. Horizontal camera stays fixed. See section 7.3 for the review.
- Level bounds: solid walls at x = 0 and x = 1280, solid floor (G0). No pits. Falling off a ledge lands on a lower surface and costs nothing.
- Floating platforms are **one-way** (jump up through them, land on top). Ground G0 and slopes are solid.

Data format in data/levels/level_01.json: each platform is {id, surface, x1, y1, x2, y2, depth, oneWay}, a top-surface line from (x1, y1) to (x2, y2). Slope angle is derived from the endpoints and never stored. Ids are lower case. The ground G0 is split into g0_snow_a (x 0 to 460, snow), g0_ice (x 460 to 740, ice) and g0_snow_b (x 740 to 1280, snow), all at y 2040 with depth 120. Other platforms and slopes have depth 24. s2 is stored from its high end (320, 1320) to its low end (460, 1460). All coordinates below match level_01.json exactly (checked by script).

### 4.2 Platforms (top surface y; rect = x, y, width, height)
| ID | x0 | x1 | Top y | Width | Surface | Type |
|---|---|---|---|---|---|---|
| G0 | 0 | 1280 | 2040 | 1280 | snow, ice segment x 460 to 740 | solid ground |
| L1 | 0 | 280 | 1900 | 280 | snow | one-way ledge (berry detour) |
| P1 | 900 | 1260 | 1880 | 360 | snow | one-way |
| P2 | 400 | 760 | 1740 | 360 | snow | one-way |
| P3 | 880 | 1260 | 1600 | 380 | snow | one-way |
| P4 | 460 | 840 | 1460 | 380 | snow | one-way |
| P5 | 20 | 380 | 1320 | 360 | ice | one-way |
| P6 | 500 | 880 | 1180 | 380 | snow | one-way |
| P7 | 960 | 1260 | 1040 | 300 | snow | one-way |
| P8 | 380 | 800 | 900 | 420 | snow | one-way |
| P9 | 20 | 340 | 760 | 320 | snow | one-way |
| TOP | 500 | 1180 | 620 | 680 | snow | one-way |

Platform thickness 24 px (drawing and one-way collision band).

### 4.3 Slopes (surface line from low end to high end)
| ID | Low end (x, y) | High end (x, y) | Rise / run | Angle | Snowball uphill |
|---|---|---|---|---|---|
| S1 | (580, 2040) | (900, 1880) | 160 / 320 (1:2) | 26.57 deg | slowed (factor 0.653 at mass 1) |
| S2 | (460, 1460) | (320, 1320) | 140 / 140 (1:1) | 45.00 deg | blocked (>= 35 deg) |

S1 joins G0 to P1. S2 joins P4 to P5 (top end x = 320 lies on P5, which spans x 20 to 380).

### 4.4 Placements (feet-centre x, surface y)
| Item | ID | x | y | Platform | Patrol bounds (x) |
|---|---|---|---|---|---|
| Player spawn | SPAWN | 120 | 2040 | G0 | - |
| Snow Imp | IMP-1 | 1080 | 1880 | P1 | 940 to 1220 |
| Snow Imp | IMP-2 | 1070 | 1600 | P3 | 920 to 1220 |
| Snow Imp | IMP-3 | 690 | 1180 | P6 | 540 to 840 |
| Snow Imp | IMP-4 | 590 | 900 | P8 | 420 to 760 |
| Ice Berry | B1 | 300 | 2040 | G0 (berry centre 36 px above surface) | - |
| Ice Berry | B2 | 140 | 1900 | L1 | - |
| Ice Berry | B3 | 580 | 1740 | P2 | - |
| Ice Berry | B4 | 200 | 1320 | P5 | - |
| Ice Berry | B5 | 1110 | 1040 | P7 | - |
| Ice Berry | B6 | 840 | 620 | TOP | - |

4 Snow Imps, 6 Ice Berries. No winter objects, no other enemy or collectable types.

### 4.5 Sketch (not to scale; y grows downward, top of level at top)
~~~
 y=620   TOP  [======== B6 ========]
 y=760   P9 [=====]
 y=900          P8 [====== IMP-4 ======]
 y=1040                          P7 [== B5 ==]
 y=1180            P6 [===== IMP-3 =====]
 y=1320  P5 [== B4 ==] (ice)
 y=1460            P4 [=======]   S2 (45 deg) rises left from P4 to P5
 y=1600                     P3 [===== IMP-2 =====]
 y=1740         P2 [==== B3 ====]
 y=1880  L1 [B2]                  P1 [===== IMP-1 =====]
 y=2040  G0 [SPAWN  B1 .... ice .... /S1 26.57 deg/ ]
~~~

---

## 5. Level 1 Checks (math against starter tuning)

Jump apex = 200 px. Time for a full jump to come back down to a height h above take-off: t = (800 + sqrt(800^2 - 2 x 1600 x h)) / 1600. Horizontal reach in that window = 300 px/s x t. Gap = horizontal separation between facing platform edges (0 when they overlap).

| Jump | Rise (px) | Gap (px) | Window (s) | Reach (px) | Margin (px) | Result |
|---|---|---|---|---|---|---|
| G0 -> L1 | 140 | 0 (overlap) | 0.774 | 232.2 | 232.2 | OK |
| G0 -> P1 | 160 | 0 (via S1, or jump) | 0.724 | 217.1 | 217.1 | OK |
| L1 -> P2 | 160 | 120 | 0.724 | 217.1 | 97.1 | OK |
| P1 -> P2 | 140 | 140 | 0.774 | 232.2 | 92.2 | OK |
| P2 -> P3 | 140 | 120 | 0.774 | 232.2 | 112.2 | OK |
| P3 -> P4 | 140 | 40 | 0.774 | 232.2 | 192.2 | OK |
| P4 -> P5 | 140 | 80 | 0.774 | 232.2 | 152.2 | OK |
| P5 -> P6 | 140 | 120 | 0.774 | 232.2 | 112.2 | OK |
| P6 -> P7 | 140 | 80 | 0.774 | 232.2 | 152.2 | OK |
| P7 -> P8 | 140 | 160 | 0.774 | 232.2 | 72.2 | OK |
| P8 -> P9 | 140 | 40 | 0.774 | 232.2 | 192.2 | OK |
| P9 -> TOP | 140 | 160 | 0.774 | 232.2 | 72.2 | OK |

- Every rise (140 to 160 px) is below the 200 px apex, margin at least 40 px. Smallest horizontal margin 72 px (about 0.24 s of run).
- Slopes: S1 = atan(160/320) = 26.57 deg, between slow-start 15 and block 35, so slowed, not blocked. S2 = atan(140/140) = 45 deg, at or above 35, so blocked for the snowball; the elf can still walk it (max walkable 50) but does not need to, because P4 -> P5 is a jump.
- Growth: mass 2.0 needs (2.0 - 1.0) / 0.005 = 200 px of rolling. Max mass 4.0 needs 600 px.
  - G0: from spawn x 120 to the start of the ice segment at x 460 is 340 px of snow, which is >= 200 px, so mass 2.0 is reachable on snow alone before the ice and before S1 (slope foot at x 580).
  - Regrow platforms: P1 360, P3 380, P6 380, P8 420 px wide, all >= 200 px plus the elf and ball width.
- Release reach: 540 px on snow, 690 px on ice within 1.5 s. Largest Imp platform is 420 px wide, so a release from one end reaches an Imp anywhere on the same platform.
- Launch: apex 18 px, so the hop clears nothing tall; all Imp hits in the walkthrough are on the same platform.
- Shove reach 48 px is close range; not needed for the walkthrough.

Verification script (scratch, not a deliverable): /workspace/frost-twins-design-checks/level1_check_1280.py. These are computed checks, not a live-engine run.

---

## 6. Level 1 Walkthrough (clears every Snow Imp)

Inputs are named actions. Each Snow Imp is defeated by a released snowball of mass >= 2.0 on its own platform.

1. **Start** at SPAWN (120, 2040) on G0, 2 lives, score 0, Imps remaining 4.
2. Move right along G0. A snowball forms and grows. Pass B1 (optional, +100). Keep rolling right; by x 460 the ball has rolled 340 px on snow, mass >= 2.0 (about 2.7). Cross the ice segment (momentum carries) to the foot of S1 at x 580.
3. Push the ball up **S1** (26.57 deg, slowed to about 65% push speed, not blocked) onto **P1**.
4. On P1, face right toward **IMP-1** and **release**. The ball rolls forward and launches, reaches IMP-1 within the 360 px platform (range 540 px), mass >= 2.0 defeats it. Imps remaining 3.
5. Jump left from P1 to **P2** (rise 140, gap 140, margin 92). 
   - Optional detour: drop or jump down-left to L1 and take B2 (+100), then jump up-right from L1 to P2 (rise 160, gap 120, margin 97).
6. On P2 move to form and grow a new snowball over the 360 px width until mass >= 2.0 (200 px). Take B3 (optional).
7. Jump right from P2 to **P3** (rise 140, gap 120, margin 112). If the jump left the ball behind on P2, regrow on P3 (380 px wide) to mass >= 2.0.
8. On P3 face **IMP-2**, release a mass >= 2.0 ball. IMP-2 defeated. Imps remaining 2.
9. Jump left from P3 to **P4** (rise 140, gap 40). Do not try to push a ball up **S2** (45 deg, blocked). Jump left from P4 to **P5** (rise 140, gap 80, margin 152).
10. P5 is ice: the elf slides, so use short taps. Take B4 (optional). Jump right from P5 to **P6** (rise 140, gap 120, margin 112).
11. On P6 (snow, 380 px wide) grow a snowball to mass >= 2.0, face **IMP-3**, release. IMP-3 defeated. Imps remaining 1.
12. Jump right from P6 to **P7** (rise 140, gap 80). Take B5 (optional). Jump left from P7 to **P8** (rise 140, gap 160, margin 72; the longest gap).
13. On P8 (420 px wide) grow a snowball to mass >= 2.0, face **IMP-4**, release. IMP-4 defeated. Imps remaining 0. **Level complete.**
14. Optional after the last Imp is not needed; if IMP-4 is not the last because the player took a different order, the level ends when the last one falls. Optional berries on P9 and TOP: from P8 jump left to P9 (rise 140, gap 40), then right to TOP (rise 140, gap 160) for B6. No Imp is placed there, so they are never required.

Reachability: every Imp stands on a platform on the climb route (P1, P3, P6, P8), every climb step is within jump reach (section 5), Imps never leave their platform, and the player can drop back down to lower platforms by walking off edges. No Imp can be left unreachable.

Lives: the walkthrough takes no hits. If a hit happens with a life left, the elf respawns at SPAWN with defeated Imps still defeated and repeats the climb for the rest.

---

## 7. Debug / Simple-Editor Needs and Coordination

### 7.1 What the debug window should expose for design tuning
- Sliders for every tunable in section 3, using its min, max and step, plus a numeric field. Slider edits change the live values and show in the JSON editor.
- Live readouts: elf velocity, grounded/surface type, current slope angle under the elf, snowball mass, radius and state (held, left behind, released, time left of 1.5 s), uphill push factor, lives, Imps remaining, score.
- Debug visuals: gameplay.json -> debug.overlays lists hitboxes, velocities, mass, surfaceType, slopeAngles, patrolBounds and cameraBounds (all false at start).
- Actions already in scope: force-grow/reset snowball, teleport, spawn/kill Snow Imp, reset level, spawn/remove objects, live JSON edit, browser save/load JSON.

### 7.2 Coordination with GT-TechnicalDesigner: complete
GT-TechnicalDesigner wrote and validated the schemas and starter JSON (tools/validate: 5 files, 579 checks, PASS; re-run by GT-GamesDesigner with the same result). Alignment status of the earlier coordination points:

| Earlier point | Resolution in data |
|---|---|
| Coordinates and units | Confirmed: origin top-left, +y down, logical px, actors feet-centre, platforms top-surface lines, berries centre points. |
| Logical resolution | 1280 x 720 landscape in gameplay.json -> display. Jeff's confirmation is still a project follow-up. |
| Key names | Final names used throughout section 3. |
| Defeat threshold | One source: enemies.snow_imp.defeatMass = 2.0. snowball.defeatsImpAtMass removed from this doc. |
| Ground deceleration duplicate | player.groundDecel merged into surfaces.snow.decel = 3000. Removed from this doc. |
| Level format | Platforms {id, surface, x1, y1, x2, y2, depth, oneWay}; slope angle derived; G0 split into g0_snow_a, g0_ice, g0_snow_b. |
| Slider metadata | Inline {value, min, max, step, unit} on every tunable. |
| Edge-case rules | Locked in gameplay.json -> rules (section 3.8). |
| Ice Berry effects | "effects": [] required, maxItems 0 in M1. |

Level 1 geometry, spawn, Imp placements and patrol bounds, and berry placements in level_01.json match section 4 exactly. level_01.json also carries a walkthrough array (22 steps) that follows section 6, including the optional detours.

One wording point, no data change needed: the foot of S1 (x 580) lies inside the G0 ice segment (x 460 to 740). This is as designed. Growth to mass 2.0 is reached on snow before x 460 (section 5), and growth also happens on ice.

### 7.3 Review of the three items GT-TechnicalDesigner flagged

**1. collectables.ice_berry.pickupRadius = 28 px: accept as-is.**
- Elf body is 40 x 64 px. Each berry centre is 36 px above its surface, so it sits inside the standing elf's vertical span (0 to 64 px above the feet).
- Walking past a berry collects it when the horizontal distance from the elf's centre to the berry centre is at most 20 + 28 = 48 px. That is a forgiving but fair pickup, about one body width to either side.
- All 6 berries (b1 to b6) are on flat platforms with this 36 px offset, so none needs a jump to collect.
- The radius is smaller than the 140 px vertical spacing between ledges, so a berry cannot be picked up from a different ledge by accident.

**2. camera.followScreenYRatio = 0.6: accept as-is.**
- At 0.6 the elf's feet sit at screen y 432 of 720. That leaves 432 px of view above the feet (368 px above the elf's head) and 288 px below.
- Level 1 climbs upward, so more view above is right. The next ledge (140 to 160 px above) and a full jump apex (200 px) are well inside the view above, and the ledge 140 px below stays visible (screen y 572).
- With the 80 px deadzone the feet can drift 40 px up, leaving at least 392 px of view above the feet. Still enough.
- smoothingTime 0.2 s is reasonable. Recheck in the live engine on a phone in M1-B7, especially with the touch controls drawn over the bottom of the screen.

**3. input.json touch layout: accept, with two small recommendations.**
Layout in logical 1280 x 720 (rectangles computed from anchor and offsets):
| Control | Action | Rectangle (x, y, w, h) |
|---|---|---|
| touch_left | move_left | 40, 560, 120, 120 |
| touch_right | move_right | 190, 560, 120, 120 |
| touch_jump | jump | 1112, 552, 128, 128 |
| touch_snowball | snowball (release) | 978, 568, 112, 112 |
| touch_shove | shove | 1144, 434, 96, 96 |
| touch_pause | pause | 1184, 24, 72, 72 |
| touch_debug | debug_toggle | 1092, 24, 72, 72 |

- Good: left thumb moves (two buttons, bottom left), right thumb jumps and releases (bottom right), shove sits above jump as the secondary action. The middle of the screen (x 310 to 978) is free, so the play area is not covered. No controls overlap.
- Gestures: tapToMove (stopDistance 24) and swipeUpJump (minDistance 80) are both enabled, matching the locked "tap-to-move / gesture" control. They do not conflict with the core loop as long as touches that start on a control are consumed by the control. Swipe up cannot release or shove, so those stay on buttons.
- Core loop check: rolling and growing come from moving, release is the snowball button, shove is secondary. All are reachable with two thumbs.
- Recommendation A (ergonomics): pause and debug are 72 x 72 logical px, which is about 36 to 43 CSS px on a landscape phone (the 1280 x 720 frame scales to roughly 0.5 to 0.6 on common phones). That is under the usual 44 pt touch minimum. They are not gameplay-critical, but debug_toggle in the top-right corner is easy to hit by accident. Suggest making the debug toggle keyboard-only (Backquote / F2) or hidden behind pause in release builds, and enlarging pause to about 88 px if GT-UI agrees. Not blocking for M1.
- Recommendation B (screen coverage): the bottom controls cover the bottom 160 px of the view, which is inside the 288 px below the elf, so the elf herself is not covered. Fine.
- Recommendation C (to confirm in playtest): check that tap-to-move does not fight the snowball push, because a tap target behind the elf turns her around and may leave the ball behind. Behaviour should be the same as pressing the opposite direction key.

---

## 8. Open Items
- GT-TechnicalDesigner alignment: **complete** (section 7.2).
- Live-engine check of the walkthrough is not possible in M1-B1 (engine gameplay arrives in M1-B2 to M1-B4). The walkthrough must be run in the live engine by GT-Playtester in M1-B4/M1-B7.
- Jeff to confirm the 1280 x 720 logical resolution (project follow-up).
- Optional, non-blocking: touch recommendations in section 7.3 (debug toggle exposure, pause button size), for GT-UI / GT-TechnicalDesigner.
- GT-Code: main.js still reads the optional display manifest entry; GT-TechnicalDesigner notes it should read gameplay.json -> display.
- Reference files for the games-designer skill are not installed, so the summary format follows the skill text.
