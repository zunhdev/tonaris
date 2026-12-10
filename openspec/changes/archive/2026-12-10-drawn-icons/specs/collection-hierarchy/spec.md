## MODIFIED Requirements

### Requirement: Folders and lists have icons
An owner SHALL give a folder or list one of a fixed set of icons drawn for Tonaris, or none, from its menu's Icon… or the palette's Icon… (FR-01.20, DS-27). The icon SHALL replace the folder or list glyph in the sidebar's tree, folder rows and cards, and search, in the folder's or list's color. Setting an icon SHALL be an ordinary change: it switches to Editing mode, reaches the owner's other sessions, and waits offline like other changes.

#### Scenario: Giving a folder an icon from its menu
- **WHEN** an owner chooses Icon… in the folder 'Metal''s menu and picks Horns
- **THEN** 'Metal' shows horns in place of the folder glyph, Editing mode is on, and the icon is kept after a reload

#### Scenario: Giving a list an icon from the palette
- **WHEN** an owner focuses the list 'Doom', opens the palette, runs Icon… and picks Tolling bell
- **THEN** 'Doom' shows a bell

#### Scenario: Clearing an icon
- **WHEN** an owner picks No icon for 'Metal'
- **THEN** 'Metal' shows the folder glyph again

## ADDED Requirements

### Requirement: An icon given once stays
An icon's name SHALL never be renamed or removed from the set, only redrawn, so a folder or list keeps the icon it was given when the set changes (FR-01.20, DS-19, TON-332).

#### Scenario: An icon from the first set
- **WHEN** a folder was given Guitar before the icons were redrawn
- **THEN** it still has Guitar, in the new drawing
