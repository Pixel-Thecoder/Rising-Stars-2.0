import {
  AIPlayer,
  MatchSummary,
  PersonalityType,
  Position,
  SignatureMasteryLevel,
  SignatureMoveCategory,
  SignatureMoveDefinition,
  SignatureMoveProgress,
  TrainingFocus,
  UserPlayer,
  DecisionMemoryState,
} from '../types/game';

const OUTFIELD: Position[] = ['CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF'];
const ATTACKING: Position[] = ['CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF'];
const STRIKERS_AND_WIDE: Position[] = ['LW', 'RW', 'ST', 'CF', 'CAM'];
const PLAYMAKERS: Position[] = ['CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'LWB', 'RWB'];
const DEFENDERS: Position[] = ['CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM'];

export const SIGNATURE_MOVES_CATALOG: SignatureMoveDefinition[] = [
  // DRIBBLING (8)
  {
    id: 'drib_close_control',
    name: 'Close-Control Dribble',
    category: 'Dribbling',
    description: 'Keep the ball glued to your feet through crowded pockets without surrendering possession.',
    allowedPositions: OUTFIELD,
    applicableSituations: ['surrounded_pressure', 'inside_box', 'midfield_progression'],
    primaryAttr: 'ballControl',
    secondaryAttr: 'dribbling',
    minAttrThreshold: 64,
    secondaryAttrThreshold: 62,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'dribbles',
    difficultyMod: 3,
  },
  {
    id: 'drib_quick_feint',
    name: 'Quick Feint',
    category: 'Dribbling',
    description: 'Drop a sharp shoulder feint to unbalance a closing defender and open half a yard.',
    allowedPositions: ATTACKING.concat(['CM', 'LB', 'RB', 'LWB', 'RWB']),
    applicableSituations: ['attack_space', 'surrounded_pressure'],
    primaryAttr: 'dribbling',
    secondaryAttr: 'agility',
    minAttrThreshold: 66,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'dribbles',
    difficultyMod: 2,
  },
  {
    id: 'drib_body_swerve',
    name: 'Body Swerve',
    category: 'Dribbling',
    description: 'Shift weight smoothly to glide past a sliding or lunging marker at pace.',
    allowedPositions: OUTFIELD,
    applicableSituations: ['attack_space', 'midfield_progression'],
    primaryAttr: 'balance',
    secondaryAttr: 'dribbling',
    minAttrThreshold: 65,
    secondaryAttrThreshold: 63,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'dribbles',
    difficultyMod: 2,
  },
  {
    id: 'drib_stepover',
    name: 'Step-over Combination',
    category: 'Dribbling',
    description: 'Chain rapid step-overs before exploding onto your stronger foot.',
    allowedPositions: STRIKERS_AND_WIDE.concat(['LM', 'RM']),
    applicableSituations: ['attack_space', 'inside_box'],
    primaryAttr: 'dribbling',
    secondaryAttr: 'technique',
    minAttrThreshold: 70,
    secondaryAttrThreshold: 66,
    requiredSuccessfulActions: 6,
    requiredTrainingOrExp: 3,
    requiredMatchesConsistency: 3,
    statActionKey: 'dribbles',
    difficultyMod: 1,
  },
  {
    id: 'drib_explosive_touch',
    name: 'Explosive First Touch',
    category: 'Dribbling',
    description: 'Take your first touch into open space away from pressure in one fluid motion.',
    allowedPositions: OUTFIELD,
    applicableSituations: ['attack_space', 'surrounded_pressure', 'midfield_progression'],
    primaryAttr: 'firstTouch',
    secondaryAttr: 'acceleration',
    minAttrThreshold: 66,
    secondaryAttrThreshold: 65,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'dribbles',
    difficultyMod: 3,
  },
  {
    id: 'drib_direction_change',
    name: 'Direction Change',
    category: 'Dribbling',
    description: 'Snap cleanly back inside or outside at full sprint to leave markers wrong-footed.',
    allowedPositions: ATTACKING.concat(['CM', 'LB', 'RB', 'LWB', 'RWB']),
    applicableSituations: ['attack_space', 'surrounded_pressure'],
    primaryAttr: 'agility',
    secondaryAttr: 'mobility',
    minAttrThreshold: 68,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'dribbles',
    difficultyMod: 2,
  },
  {
    id: 'drib_nutmeg',
    name: 'Nutmeg Attempt',
    category: 'Dribbling',
    description: 'Audaciously slip the ball through an advancing defender’s legs in tight space.',
    allowedPositions: STRIKERS_AND_WIDE.concat(['LM', 'RM']),
    applicableSituations: ['surrounded_pressure', 'inside_box'],
    primaryAttr: 'technique',
    secondaryAttr: 'composure',
    minAttrThreshold: 72,
    secondaryAttrThreshold: 68,
    requiredSuccessfulActions: 6,
    requiredTrainingOrExp: 3,
    requiredMatchesConsistency: 4,
    statActionKey: 'dribbles',
    difficultyMod: -2,
  },
  {
    id: 'drib_flair',
    name: 'Flair Dribble',
    category: 'Dribbling',
    description: 'Improvised flicks and deceptive touches to dismantle compact defensive blocks.',
    allowedPositions: ['LW', 'RW', 'CAM', 'CF', 'ST', 'LM', 'RM'],
    applicableSituations: ['attack_space', 'surrounded_pressure', 'inside_box'],
    primaryAttr: 'dribbling',
    secondaryAttr: 'technique',
    minAttrThreshold: 74,
    secondaryAttrThreshold: 70,
    requiredSuccessfulActions: 7,
    requiredTrainingOrExp: 3,
    requiredMatchesConsistency: 4,
    statActionKey: 'dribbles',
    difficultyMod: -1,
  },

  // PASSING & PLAYMAKING (7)
  {
    id: 'pass_through_ball',
    name: 'Through-Ball Specialist',
    category: 'Passing & Playmaking',
    description: 'Dissect the backline with weighted passes timed perfectly to teammates’ runs.',
    allowedPositions: PLAYMAKERS.concat(['ST', 'CF']),
    applicableSituations: ['attack_space', 'midfield_progression', 'protect_late_lead'],
    primaryAttr: 'vision',
    secondaryAttr: 'shortPassing',
    minAttrThreshold: 66,
    secondaryAttrThreshold: 65,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'keyPasses',
    difficultyMod: 3,
  },
  {
    id: 'pass_no_look',
    name: 'No-Look Pass',
    category: 'Passing & Playmaking',
    description: 'Disguise your eye line to freeze defenders before releasing a runner.',
    allowedPositions: ['CAM', 'CM', 'LW', 'RW', 'CF'],
    applicableSituations: ['surrounded_pressure', 'attack_space'],
    primaryAttr: 'vision',
    secondaryAttr: 'composure',
    minAttrThreshold: 72,
    secondaryAttrThreshold: 68,
    requiredSuccessfulActions: 6,
    requiredTrainingOrExp: 3,
    requiredMatchesConsistency: 4,
    statActionKey: 'keyPasses',
    difficultyMod: 0,
  },
  {
    id: 'pass_outside_foot',
    name: 'Outside-Foot Pass',
    category: 'Passing & Playmaking',
    description: 'Bend an incisive trivela pass around defenders without breaking stride.',
    allowedPositions: PLAYMAKERS.concat(['CF', 'ST']),
    applicableSituations: ['attack_space', 'midfield_progression'],
    primaryAttr: 'curve',
    secondaryAttr: 'technique',
    minAttrThreshold: 70,
    secondaryAttrThreshold: 68,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 3,
    requiredMatchesConsistency: 3,
    statActionKey: 'keyPasses',
    difficultyMod: 1,
  },
  {
    id: 'pass_long_switch',
    name: 'Long-Range Switch',
    category: 'Passing & Playmaking',
    description: 'Zip a crisp diagonal ball across the pitch to exploit weak-side space.',
    allowedPositions: ['CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM'],
    applicableSituations: ['midfield_progression', 'surrounded_pressure', 'protect_late_lead'],
    primaryAttr: 'longPassing',
    secondaryAttr: 'vision',
    minAttrThreshold: 66,
    secondaryAttrThreshold: 62,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'keyPasses',
    difficultyMod: 3,
  },
  {
    id: 'pass_disguised',
    name: 'Disguised Pass',
    category: 'Passing & Playmaking',
    description: 'Hold body shape as if shooting before sliding a reverse pass into the box.',
    allowedPositions: ['CAM', 'CM', 'LW', 'RW', 'CF', 'ST'],
    applicableSituations: ['inside_box', 'attack_space'],
    primaryAttr: 'decisions',
    secondaryAttr: 'shortPassing',
    minAttrThreshold: 68,
    secondaryAttrThreshold: 66,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'keyPasses',
    difficultyMod: 2,
  },
  {
    id: 'pass_one_touch',
    name: 'One-Touch Combination',
    category: 'Passing & Playmaking',
    description: 'Bounce instant give-and-go combinations to shatter pressing traps.',
    allowedPositions: OUTFIELD,
    applicableSituations: ['surrounded_pressure', 'midfield_progression', 'attack_space'],
    primaryAttr: 'firstTouch',
    secondaryAttr: 'teamwork',
    minAttrThreshold: 65,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 6,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'keyPasses',
    difficultyMod: 4,
  },
  {
    id: 'pass_creative_final',
    name: 'Creative Final Pass',
    category: 'Passing & Playmaking',
    description: 'Unlock parked defenses with pinpoint cutbacks and lofted dinks into the six-yard zone.',
    allowedPositions: ATTACKING.concat(['CM']),
    applicableSituations: ['attack_space', 'inside_box'],
    primaryAttr: 'vision',
    secondaryAttr: 'crossing',
    minAttrThreshold: 71,
    secondaryAttrThreshold: 65,
    requiredSuccessfulActions: 6,
    requiredTrainingOrExp: 3,
    requiredMatchesConsistency: 4,
    statActionKey: 'keyPasses',
    difficultyMod: 2,
  },

  // SHOOTING (7)
  {
    id: 'shot_finesse',
    name: 'Finesse Shot',
    category: 'Shooting',
    description: 'Open your body and curl a composed finish inside the far post.',
    allowedPositions: STRIKERS_AND_WIDE.concat(['LM', 'RM', 'CM', 'LB', 'RB', 'LWB', 'RWB']),
    applicableSituations: ['inside_box', 'attack_space', 'set_piece'],
    primaryAttr: 'finishing',
    secondaryAttr: 'curve',
    minAttrThreshold: 66,
    secondaryAttrThreshold: 62,
    requiredSuccessfulActions: 3,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'goals',
    difficultyMod: 3,
  },
  {
    id: 'shot_power_long',
    name: 'Powerful Long Shot',
    category: 'Shooting',
    description: 'Unleash clean, dipping strikes from 22–30 yards when space opens.',
    allowedPositions: ATTACKING.concat(['CM', 'CDM', 'CB', 'LB', 'RB', 'LWB', 'RWB']),
    applicableSituations: ['attack_space', 'midfield_progression', 'set_piece'],
    primaryAttr: 'longShots',
    secondaryAttr: 'shotPower',
    minAttrThreshold: 68,
    secondaryAttrThreshold: 68,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'shots',
    difficultyMod: 0,
  },
  {
    id: 'shot_first_time',
    name: 'First-Time Finish',
    category: 'Shooting',
    description: 'Strike crosses and cutbacks cleanly without needing a settling touch.',
    allowedPositions: ['ST', 'CF', 'LW', 'RW', 'CAM'],
    applicableSituations: ['inside_box'],
    primaryAttr: 'finishing',
    secondaryAttr: 'composure',
    minAttrThreshold: 68,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'goals',
    difficultyMod: 2,
  },
  {
    id: 'shot_chip',
    name: 'Chip Finish',
    category: 'Shooting',
    description: 'Lift a delicate dink over a rushing goalkeeper in 1v1 duels.',
    allowedPositions: ['ST', 'CF', 'LW', 'RW', 'CAM'],
    applicableSituations: ['inside_box'],
    primaryAttr: 'composure',
    secondaryAttr: 'technique',
    minAttrThreshold: 72,
    secondaryAttrThreshold: 68,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 3,
    requiredMatchesConsistency: 4,
    statActionKey: 'goals',
    difficultyMod: 0,
  },
  {
    id: 'shot_outside_foot',
    name: 'Outside-Foot Finish',
    category: 'Shooting',
    description: 'Whip a deceptive finish away from the keeper with the outside of the boot.',
    allowedPositions: STRIKERS_AND_WIDE,
    applicableSituations: ['inside_box', 'attack_space'],
    primaryAttr: 'technique',
    secondaryAttr: 'finishing',
    minAttrThreshold: 71,
    secondaryAttrThreshold: 67,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 3,
    requiredMatchesConsistency: 3,
    statActionKey: 'goals',
    difficultyMod: 1,
  },
  {
    id: 'shot_volley',
    name: 'Volleys',
    category: 'Shooting',
    description: 'Meet bouncing or aerial balls mid-stride with crisp, controlled power.',
    allowedPositions: ['ST', 'CF', 'LW', 'RW', 'CAM', 'CM', 'CB', 'LB', 'RB', 'LWB', 'RWB'],
    applicableSituations: ['inside_box', 'set_piece'],
    primaryAttr: 'volleys',
    secondaryAttr: 'balance',
    minAttrThreshold: 68,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'goals',
    difficultyMod: 1,
  },
  {
    id: 'shot_curled',
    name: 'Curled Finish',
    category: 'Shooting',
    description: 'Wrap sharp bend around defenders into the top corner.',
    allowedPositions: ATTACKING.concat(['CM']),
    applicableSituations: ['attack_space', 'inside_box', 'set_piece'],
    primaryAttr: 'curve',
    secondaryAttr: 'finishing',
    minAttrThreshold: 69,
    secondaryAttrThreshold: 65,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'goals',
    difficultyMod: 2,
  },

  // MOVEMENT & ATTACKING (6)
  {
    id: 'move_intelligent_runs',
    name: 'Intelligent Runs',
    category: 'Movement & Attacking',
    description: 'Time blindside runs into pockets between center-backs and full-backs.',
    allowedPositions: ATTACKING.concat(['CM']),
    applicableSituations: ['attack_space', 'inside_box'],
    primaryAttr: 'offTheBall',
    secondaryAttr: 'decisions',
    minAttrThreshold: 66,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'runs',
    difficultyMod: 3,
  },
  {
    id: 'move_late_box',
    name: 'Late Box Arrival',
    category: 'Movement & Attacking',
    description: 'Ghost into the penalty spot late to attack pullbacks unmarked.',
    allowedPositions: ['CM', 'CAM', 'CDM', 'LM', 'RM'],
    applicableSituations: ['inside_box', 'attack_space'],
    primaryAttr: 'offTheBall',
    secondaryAttr: 'anticipation',
    minAttrThreshold: 67,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'runs',
    difficultyMod: 3,
  },
  {
    id: 'move_quick_accel',
    name: 'Quick Acceleration',
    category: 'Movement & Attacking',
    description: 'Detonate over the first five yards to separate cleanly from your marker.',
    allowedPositions: OUTFIELD,
    applicableSituations: ['attack_space', 'protect_late_lead'],
    primaryAttr: 'acceleration',
    secondaryAttr: 'sprintSpeed',
    minAttrThreshold: 68,
    secondaryAttrThreshold: 65,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'dribbles',
    difficultyMod: 2,
  },
  {
    id: 'move_counter_spec',
    name: 'Counterattack Specialist',
    category: 'Movement & Attacking',
    description: 'Exploit disorganized defenses during rapid defensive-to-attacking transitions.',
    allowedPositions: STRIKERS_AND_WIDE.concat(['LM', 'RM', 'CM']),
    applicableSituations: ['attack_space', 'protect_late_lead'],
    primaryAttr: 'sprintSpeed',
    secondaryAttr: 'offTheBall',
    minAttrThreshold: 68,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'runs',
    difficultyMod: 3,
  },
  {
    id: 'move_space_creation',
    name: 'Space Creation',
    category: 'Movement & Attacking',
    description: 'Drag defenders out of shape to open lanes for attacking teammates.',
    allowedPositions: ATTACKING.concat(['CM']),
    applicableSituations: ['surrounded_pressure', 'inside_box'],
    primaryAttr: 'teamwork',
    secondaryAttr: 'offTheBall',
    minAttrThreshold: 66,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'keyPasses',
    difficultyMod: 3,
  },
  {
    id: 'move_line_exploit',
    name: 'Defensive-Line Exploitation',
    category: 'Movement & Attacking',
    description: 'Hover right on the shoulder of the last defender without straying offside.',
    allowedPositions: ['ST', 'CF', 'LW', 'RW'],
    applicableSituations: ['attack_space'],
    primaryAttr: 'anticipation',
    secondaryAttr: 'acceleration',
    minAttrThreshold: 69,
    secondaryAttrThreshold: 66,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 3,
    requiredMatchesConsistency: 3,
    statActionKey: 'goals',
    difficultyMod: 2,
  },

  // DEFENDING (5)
  {
    id: 'def_anticipation',
    name: 'Anticipation Interception',
    category: 'Defending',
    description: 'Step ahead of receivers by reading passing angles half a second early.',
    allowedPositions: DEFENDERS.concat(['LM', 'RM']),
    applicableSituations: ['defend_counter', 'protect_late_lead', 'midfield_progression'],
    primaryAttr: 'interceptions',
    secondaryAttr: 'anticipation',
    minAttrThreshold: 65,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'interceptions',
    difficultyMod: 4,
  },
  {
    id: 'def_timed_tackle',
    name: 'Timed Tackle',
    category: 'Defending',
    description: 'Wait for the heavy touch, then dispossess cleanly without conceding a foul.',
    allowedPositions: DEFENDERS,
    applicableSituations: ['defend_counter', 'protect_late_lead'],
    primaryAttr: 'tackling',
    secondaryAttr: 'decisions',
    minAttrThreshold: 66,
    secondaryAttrThreshold: 63,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'tackles',
    difficultyMod: 3,
  },
  {
    id: 'def_positioning',
    name: 'Defensive Positioning',
    category: 'Defending',
    description: 'Hold compact spatial discipline to suffocate central danger zones.',
    allowedPositions: DEFENDERS,
    applicableSituations: ['defend_counter', 'protect_late_lead'],
    primaryAttr: 'defensivePositioning',
    secondaryAttr: 'concentration',
    minAttrThreshold: 66,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'interceptions',
    difficultyMod: 5,
  },
  {
    id: 'def_recovery',
    name: 'Recovery Challenge',
    category: 'Defending',
    description: 'Track back at full tilt to execute last-ditch interventions inside the box.',
    allowedPositions: ['CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM'],
    applicableSituations: ['defend_counter'],
    primaryAttr: 'sprintSpeed',
    secondaryAttr: 'tackling',
    minAttrThreshold: 67,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'tackles',
    difficultyMod: 2,
  },
  {
    id: 'def_aerial',
    name: 'Aerial Dominance',
    category: 'Defending',
    description: 'Command high crosses and defensive set pieces through leap and body strength.',
    allowedPositions: ['CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'ST', 'CF'],
    applicableSituations: ['defend_counter', 'set_piece', 'protect_late_lead'],
    primaryAttr: 'heading',
    secondaryAttr: 'jumping',
    minAttrThreshold: 67,
    secondaryAttrThreshold: 66,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'aerials',
    difficultyMod: 4,
  },

  // GOALKEEPING (5)
  {
    id: 'gk_one_on_one',
    name: 'One-on-One Specialist',
    category: 'Goalkeeping',
    description: 'Close angles decisively and stay upright until the striker commits.',
    allowedPositions: ['GK'],
    applicableSituations: ['goalkeeper_threat'],
    primaryAttr: 'oneOnOne',
    secondaryAttr: 'bravery',
    minAttrThreshold: 65,
    secondaryAttrThreshold: 60,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'saves',
    difficultyMod: 4,
  },
  {
    id: 'gk_reflex',
    name: 'Reflex Save',
    category: 'Goalkeeping',
    description: 'React instantaneously to deflected and close-range strikes.',
    allowedPositions: ['GK'],
    applicableSituations: ['goalkeeper_threat'],
    primaryAttr: 'reflexes',
    secondaryAttr: 'agility',
    minAttrThreshold: 67,
    secondaryAttrThreshold: 60,
    requiredSuccessfulActions: 5,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'saves',
    difficultyMod: 4,
  },
  {
    id: 'gk_cross_collection',
    name: 'Cross Collection',
    category: 'Goalkeeping',
    description: 'Claim high deliveries cleanly in traffic to relieve defensive pressure.',
    allowedPositions: ['GK'],
    applicableSituations: ['goalkeeper_threat', 'set_piece'],
    primaryAttr: 'aerialAbility',
    secondaryAttr: 'handling',
    minAttrThreshold: 65,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'saves',
    difficultyMod: 4,
  },
  {
    id: 'gk_long_dist',
    name: 'Long Distribution',
    category: 'Goalkeeping',
    description: 'Drive accurate side-volleys and goal kicks straight into attacking pockets.',
    allowedPositions: ['GK'],
    applicableSituations: ['goalkeeper_threat', 'protect_late_lead'],
    primaryAttr: 'kicking',
    secondaryAttr: 'distribution',
    minAttrThreshold: 64,
    secondaryAttrThreshold: 64,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'saves',
    difficultyMod: 3,
  },
  {
    id: 'gk_quick_counter',
    name: 'Quick Counterattack Distribution',
    category: 'Goalkeeping',
    description: 'Launch instant throws or passes seconds after claiming a shot.',
    allowedPositions: ['GK'],
    applicableSituations: ['goalkeeper_threat'],
    primaryAttr: 'throwing',
    secondaryAttr: 'decisions',
    minAttrThreshold: 65,
    secondaryAttrThreshold: 62,
    requiredSuccessfulActions: 4,
    requiredTrainingOrExp: 2,
    requiredMatchesConsistency: 3,
    statActionKey: 'saves',
    difficultyMod: 3,
  },
];

export const SIGNATURE_MOVES_BY_ID = new Map<string, SignatureMoveDefinition>(
  SIGNATURE_MOVES_CATALOG.map((m) => [m.id, m])
);

export function createInitialSignatureMoves(): SignatureMoveProgress[] {
  return SIGNATURE_MOVES_CATALOG.map((def) => ({
    moveId: def.id,
    level: 'Locked',
    progressXp: 0,
    successfulUses: 0,
    totalAttempts: 0,
    actionCountTowardUnlock: 0,
    consistentMatches: 0,
    trainingDrillCount: 0,
    bestMatchImpact: 0,
    recentMatchUses: 0,
  }));
}

function getAllAttrs(player: UserPlayer): Record<string, number> {
  return {
    ...player.attributes.technical,
    ...player.attributes.physical,
    ...player.attributes.mental,
    ...player.attributes.goalkeeper,
  };
}

function levelRank(lvl: SignatureMasteryLevel): number {
  return ['Locked', 'Discovered', 'Developing', 'Established', 'Mastered'].indexOf(lvl);
}

function promoteLevelIfReady(
  prog: SignatureMoveProgress,
  def: SignatureMoveDefinition,
  player: UserPlayer,
  date: string
): string | null {
  const attrs = getAllAttrs(player);
  const pVal = attrs[def.primaryAttr] ?? 50;
  const sVal = attrs[def.secondaryAttr] ?? 50;

  if (prog.level === 'Locked') {
    const attrsMet = pVal >= def.minAttrThreshold && sVal >= def.secondaryAttrThreshold;
    const actionsMet = prog.actionCountTowardUnlock >= def.requiredSuccessfulActions;
    const expMet = prog.trainingDrillCount >= def.requiredTrainingOrExp || player.experience.club >= 18;
    const consistencyMet = prog.consistentMatches >= def.requiredMatchesConsistency;
    const coachOk = player.coachTrust >= 48;

    if (attrsMet && actionsMet && expMet && consistencyMet && coachOk) {
      prog.level = 'Discovered';
      prog.progressXp = 15;
      prog.unlockedAtDate = date;
      return `Signature Move Discovered: ${def.name} (${def.category})`;
    }
    return null;
  }

  if (prog.level === 'Discovered' && prog.progressXp >= 100 && pVal >= def.minAttrThreshold + 3) {
    prog.level = 'Developing';
    prog.progressXp = 20;
    return `Signature Move Promoted to Developing: ${def.name}`;
  }
  if (prog.level === 'Developing' && prog.progressXp >= 100 && prog.successfulUses >= 5 && pVal >= def.minAttrThreshold + 6) {
    prog.level = 'Established';
    prog.progressXp = 20;
    return `Signature Move Promoted to Established: ${def.name}`;
  }
  if (prog.level === 'Established' && prog.progressXp >= 100 && prog.successfulUses >= 10 && pVal >= def.minAttrThreshold + 9) {
    prog.level = 'Mastered';
    prog.progressXp = 100;
    return `Signature Move MASTERED: ${def.name}!`;
  }
  return null;
}

const TRAINING_TO_MOVES_MAP: Partial<Record<TrainingFocus, string[]>> = {
  Finishing: ['shot_finesse', 'shot_first_time', 'shot_curled', 'shot_outside_foot'],
  Passing: ['pass_through_ball', 'pass_long_switch', 'pass_one_touch', 'pass_creative_final'],
  Dribbling: ['drib_close_control', 'drib_quick_feint', 'drib_stepover', 'drib_flair', 'drib_nutmeg'],
  Crossing: ['pass_creative_final', 'pass_outside_foot'],
  'Ball Control': ['drib_close_control', 'drib_explosive_touch', 'drib_body_swerve', 'pass_one_touch'],
  Tackling: ['def_timed_tackle', 'def_recovery', 'def_anticipation'],
  Heading: ['def_aerial', 'shot_volley'],
  Speed: ['move_quick_accel', 'move_counter_spec', 'def_recovery'],
  Agility: ['drib_direction_change', 'drib_quick_feint', 'drib_body_swerve'],
  Decisions: ['pass_disguised', 'move_intelligent_runs', 'def_timed_tackle'],
  Composure: ['shot_chip', 'shot_finesse', 'pass_no_look'],
  Vision: ['pass_through_ball', 'pass_no_look', 'pass_outside_foot', 'pass_creative_final'],
  Positioning: ['move_intelligent_runs', 'move_late_box', 'def_positioning'],
  'Striker Movement': ['move_intelligent_runs', 'move_line_exploit', 'shot_first_time', 'shot_finesse'],
  'Winger Attacking': ['drib_stepover', 'drib_quick_feint', 'drib_direction_change', 'move_counter_spec'],
  'Midfielder Playmaking': ['pass_through_ball', 'pass_long_switch', 'pass_disguised', 'move_late_box'],
  'Defender Positioning': ['def_positioning', 'def_anticipation', 'def_timed_tackle', 'def_aerial'],
  'Goalkeeper Training': ['gk_reflex', 'gk_one_on_one', 'gk_cross_collection', 'gk_long_dist', 'gk_quick_counter'],
};

export function evaluateSignatureMovesAfterTraining(
  player: UserPlayer,
  moves: SignatureMoveProgress[],
  focus: TrainingFocus,
  currentDate: string
): string[] {
  const feedback: string[] = [];
  const relevantIds = new Set(TRAINING_TO_MOVES_MAP[focus] || []);
  const posAllowed = (def: SignatureMoveDefinition) =>
    def.allowedPositions.includes(player.primaryPosition) ||
    (player.secondaryPosition ? def.allowedPositions.includes(player.secondaryPosition) : false);

  for (const prog of moves) {
    const def = SIGNATURE_MOVES_BY_ID.get(prog.moveId);
    if (!def || !relevantIds.has(def.id) || !posAllowed(def)) continue;

    prog.trainingDrillCount += 1;
    if (prog.level !== 'Locked' && prog.level !== 'Mastered') {
      prog.progressXp = Math.min(100, prog.progressXp + 18);
    } else if (prog.level === 'Locked') {
      // Training alone contributes drills and slight action groundwork, but never unlocks without match consistency!
      prog.actionCountTowardUnlock = Math.min(def.requiredSuccessfulActions - 1, prog.actionCountTowardUnlock + 1);
    }

    const promo = promoteLevelIfReady(prog, def, player, currentDate);
    if (promo) feedback.push(promo);
  }
  return feedback;
}

export function evaluateSignatureMovesAfterMatch(
  player: UserPlayer,
  moves: SignatureMoveProgress[],
  summary: MatchSummary,
  currentDate: string
): string[] {
  const perf = summary.userPerformance;
  if (!perf || perf.minutesPlayed < 10) return [];
  const feedback: string[] = [];

  const attemptedSet = new Set(perf.signatureMoveAttemptedIds || []);
  const succeededSet = new Set(perf.signatureMoveSucceededIds || []);

  const posAllowed = (def: SignatureMoveDefinition) =>
    def.allowedPositions.includes(player.primaryPosition) ||
    (player.secondaryPosition ? def.allowedPositions.includes(player.secondaryPosition) : false);

  for (const prog of moves) {
    const def = SIGNATURE_MOVES_BY_ID.get(prog.moveId);
    if (!def || !posAllowed(def)) continue;

    // Reset single-match diminishing-returns counter at end of match
    prog.recentMatchUses = 0;

    let matchContribution = 0;
    if (def.statActionKey === 'goals') matchContribution = perf.goals;
    else if (def.statActionKey === 'shots') matchContribution = perf.shotsOnTarget;
    else if (def.statActionKey === 'keyPasses') matchContribution = perf.keyPasses + perf.assists * 2;
    else if (def.statActionKey === 'dribbles') matchContribution = (perf.dribblesCompleted || 0) + (perf.passesCompleted >= 20 ? 1 : 0);
    else if (def.statActionKey === 'tackles') matchContribution = perf.tackles;
    else if (def.statActionKey === 'interceptions') matchContribution = perf.interceptions;
    else if (def.statActionKey === 'saves') matchContribution = perf.saves;
    else if (def.statActionKey === 'aerials') matchContribution = perf.tackles + perf.goals;
    else if (def.statActionKey === 'runs') matchContribution = perf.shots + perf.keyPasses;

    if (matchContribution > 0) {
      prog.actionCountTowardUnlock += matchContribution;
      if (perf.rating >= 6.8) {
        prog.consistentMatches += 1;
      }
    }

    if (attemptedSet.has(def.id)) {
      prog.totalAttempts += 1;
      if (succeededSet.has(def.id)) {
        prog.successfulUses += 1;
        prog.progressXp = Math.min(100, prog.progressXp + 24);
        if (perf.rating >= prog.bestMatchImpact) {
          prog.bestMatchImpact = perf.rating;
          const isIntlMatch = summary.competitionType === 'International' || summary.competitionType === 'World Cup';
          const isUserHome = isIntlMatch
            ? summary.homeName === player.nationality || summary.homeName.startsWith(`${player.nationality} `)
            : summary.homeId === player.clubId;
          const opp = isUserHome ? summary.awayName : summary.homeName;
          prog.bestMatchDescription = `${perf.rating.toFixed(1)} rating vs ${opp} (${summary.competitionName})`;
        }
      } else {
        prog.progressXp = Math.min(100, prog.progressXp + 6);
      }
    } else if (prog.level !== 'Locked' && prog.level !== 'Mastered' && matchContribution > 0 && perf.rating >= 7.0) {
      prog.progressXp = Math.min(100, prog.progressXp + 10);
    }

    const promo = promoteLevelIfReady(prog, def, player, currentDate);
    if (promo) feedback.push(promo);
  }

  return feedback;
}

export function getContextualSignatureMovesForSituation(
  player: UserPlayer,
  moves: SignatureMoveProgress[],
  situationType: string
): { def: SignatureMoveDefinition; progress: SignatureMoveProgress }[] {
  const results: { def: SignatureMoveDefinition; progress: SignatureMoveProgress }[] = [];
  for (const prog of moves) {
    if (prog.level === 'Locked') continue;
    const def = SIGNATURE_MOVES_BY_ID.get(prog.moveId);
    if (!def) continue;
    const fitsPosition =
      def.allowedPositions.includes(player.primaryPosition) ||
      (player.secondaryPosition ? def.allowedPositions.includes(player.secondaryPosition) : false);
    if (!fitsPosition) continue;
    if (!def.applicableSituations.includes(situationType)) continue;
    results.push({ def, progress: prog });
  }
  return results.sort((a, b) => levelRank(b.progress.level) - levelRank(a.progress.level));
}

export function getSignatureMoveModifier(level: SignatureMasteryLevel, recentMatchUses: number): number {
  const base =
    level === 'Mastered'
      ? 10
      : level === 'Established'
        ? 7
        : level === 'Developing'
          ? 4
          : level === 'Discovered'
            ? 2
            : 0;
  // Overusing the exact same move repeatedly in one match lowers surprise value
  const overusePenalty = Math.max(0, recentMatchUses * 4);
  return base - overusePenalty;
}

export function computePlayingIdentity(
  player: UserPlayer,
  moves: SignatureMoveProgress[],
  memory: DecisionMemoryState
): {
  title: string;
  subtitle: string;
  dominantCategory: SignatureMoveCategory | 'Developing';
} {
  const unlocked = moves.filter((m) => m.level !== 'Locked');
  if (unlocked.length === 0) {
    return {
      title: 'Emerging Prospect',
      subtitle: `Developing ${player.primaryPosition} fundamentals through training and match consistency.`,
      dominantCategory: 'Developing',
    };
  }

  const categoryScore: Record<SignatureMoveCategory, number> = {
    Dribbling: 0,
    'Passing & Playmaking': 0,
    Shooting: 0,
    'Movement & Attacking': 0,
    Defending: 0,
    Goalkeeping: 0,
  };

  for (const m of unlocked) {
    const def = SIGNATURE_MOVES_BY_ID.get(m.moveId);
    if (!def) continue;
    categoryScore[def.category] += levelRank(m.level) * 3 + m.successfulUses;
  }

  const sortedCats = (Object.entries(categoryScore) as [SignatureMoveCategory, number][]).sort((a, b) => b[1] - a[1]);
  const topCat = sortedCats[0][0];
  const { creativity, riskAppetite, reliability } = memory.tendencies;

  if (topCat === 'Goalkeeping' || player.primaryPosition === 'GK') {
    return {
      title: 'Commanding Goalkeeper',
      subtitle: 'Built around shot-stopping reflexes, box authority, and calm distribution.',
      dominantCategory: 'Goalkeeping',
    };
  }
  if (topCat === 'Shooting') {
    return {
      title: riskAppetite >= 62 ? 'Audacious Clinical Finisher' : 'Composed Penalty-Box Finisher',
      subtitle: 'High conversion instincts with signature finishes in decisive moments.',
      dominantCategory: 'Shooting',
    };
  }
  if (topCat === 'Passing & Playmaking') {
    return {
      title: creativity >= 60 ? 'Creative Tempo Architect' : 'Reliable Deep Playmaker',
      subtitle: 'Controls rhythm and unlocks defensive blocks with progressive distribution.',
      dominantCategory: 'Passing & Playmaking',
    };
  }
  if (topCat === 'Dribbling') {
    return {
      title: 'Dynamic 1v1 Specialist',
      subtitle: 'Breaks compact markers through close control, body feints, and acceleration.',
      dominantCategory: 'Dribbling',
    };
  }
  if (topCat === 'Defending') {
    return {
      title: reliability >= 60 ? 'Disciplined Defensive Anchor' : 'Aggressive Ball-Winner',
      subtitle: 'Reads danger early through anticipation, timed tackling, and positional control.',
      dominantCategory: 'Defending',
    };
  }
  return {
    title: 'Intelligent Space Exploiter',
    subtitle: 'Creates high-value chances through sharp off-the-ball movement and timing.',
    dominantCategory: 'Movement & Attacking',
  };
}

export function generateAISignatureMoves(
  position: Position,
  ovr: number,
  personality: PersonalityType,
  rng: () => number
): string[] {
  if (ovr < 60) return [];
  const eligible = SIGNATURE_MOVES_CATALOG.filter((def) => def.allowedPositions.includes(position));
  if (eligible.length === 0) return [];

  const maxCount = ovr >= 84 ? 3 : ovr >= 73 ? 2 : 1;
  const weighted = [...eligible].sort((a, b) => {
    const score = (m: SignatureMoveDefinition) => {
      let w = rng() * 10;
      if (personality === 'Creative' && (m.category === 'Dribbling' || m.category === 'Passing & Playmaking')) w += 5;
      if (personality === 'Disciplined' && (m.category === 'Defending' || m.id === 'pass_one_touch')) w += 5;
      if (personality === 'Confident' && m.category === 'Shooting') w += 4;
      return w;
    };
    return score(b) - score(a);
  });

  return weighted.slice(0, maxCount).map((m) => m.id);
}

export function seedAIPlayerSignatureMoves(players: AIPlayer[], rng: () => number): void {
  for (const p of players) {
    if (!p.signatureMoves) {
      p.signatureMoves = generateAISignatureMoves(p.position, p.ovr, p.personality, rng);
    }
  }
}

export function formatAttributeLabel(key: string): string {
  const spaced = key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (c) => c.toUpperCase());
  return spaced.replace(/\bGk\b/i, 'GK').replace(/\bPk\b/i, 'PK');
}

