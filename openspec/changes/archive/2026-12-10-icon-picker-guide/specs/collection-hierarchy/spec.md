## ADDED Requirements

### Requirement: The icon picker suggests icons that suit the name
The icon picker SHALL suggest up to six icons that suit the folder or list, from its name and the folders it is in, before anything is typed (FR-01.20, DS-27, TON-333). Icons that a neighbor or the folder it is in already has SHALL come last and name it. A name that says nothing about music SHALL get no suggestions, only the icons to browse.

#### Scenario: A subgenre named short
- **WHEN** an owner opens Icon… for 'Death' inside 'Metal', which has horns
- **THEN** the picker suggests icons for death metal, a skull first and horns last, used by 'Metal'

#### Scenario: A name that isn't about music
- **WHEN** an owner opens Icon… for the list 'To listen' at the top level
- **THEN** the picker shows no suggestions and all the icons by kind

### Requirement: Icons are found by typing
Typing in the icon picker SHALL find icons by genre, mood, decade or what they draw, with close genres' icons after them, and SHALL read a misspelling as the word meant (FR-01.20, DS-27, TON-333). Enter SHALL take the first icon found. When nothing is found, the picker SHALL say so and keep the folder's own suggestions.

#### Scenario: A genre
- **WHEN** an owner types "Death metal" in the icon picker
- **THEN** it shows a skull first among the icons for death metal, and related icons after them

#### Scenario: A thing
- **WHEN** an owner types "skull" and presses Enter
- **THEN** the folder or list gets the skull

#### Scenario: Nothing found
- **WHEN** an owner types "radiohead" for 'Death' inside 'Metal'
- **THEN** the picker says nothing was found and still suggests icons for death metal

### Requirement: Icons are browsed by genre
The icon picker SHALL let icons be browsed by genre, starting at the folder's or list's own, or all together by kind, and SHALL say what the icon under the pointer or the focus suits (FR-01.20, DS-27, TON-333). Every icon SHALL be reachable with the keyboard.

#### Scenario: Another genre's icons
- **WHEN** an owner chooses Jazz and blues in the picker's menu
- **THEN** it shows the icons that suit jazz and blues, a saxophone among them

#### Scenario: From the keyboard
- **WHEN** an owner presses ↓ in the search field and moves with the arrow keys
- **THEN** the focus moves among the icons as they are laid out, and the picker names each and what it suits
