# PokéTool

A Pokédex-themed web app for playing **Pokérole 3.0**, the tabletop role-playing game set in the Pokémon world. It's built for one gaming group: players use it to look up Pokémon, keep their Pokémon and trainer sheets, and roll dice, and the GM uses it to generate Pokémon.

**Live site:** https://itsthymetime.github.io/Pok-Tool/

PokéTool runs entirely in the browser. There are no accounts and no server: each player's Pokémon are saved on their own device, and they move between devices as export files.

## What is Pokérole?

Pokérole is a fan-made tabletop RPG set in the Pokémon universe, played with six-sided dice. Players are trainers who catch, raise and battle Pokémon. PokéTool follows the rules of the Pokérole 3.0 corebook, and the screens cite the corebook's page numbers.

## Features

### Pokédex
- Search all 1,200 Pokémon by name, type and rank, and browse every move and ability.
- Each entry shows the Pokémon's types, base stats, HP, suggested rank, abilities, the moves it learns at each rank, and its full evolution family with how each evolution happens.
- Find every Pokémon that learns a move or has an ability.

### Pokémon sheets
- A full character sheet for each Pokémon: attributes, skills, HP and Will, moves, nature, held item, happiness and loyalty, and battle numbers worked out from the rules.
- Point budgets per rank, with the rules enforced as you build.
- One-tap rolls for moves and skills, with accuracy and damage pools already worked out.
- Evolve and change form, plus battle forms (Mega Evolution, Primal Reversion, Ultra Burst, Battle Bond and more) that switch on and off mid-battle.

### Trainer sheet
- The trainer's attributes, skills, backpack, badges and picture, with the current team read live from the party.

### Box
- A party of six and boxes of 30, laid out like the games' storage system, with drag-and-drop or tap-to-move, box names and search.

### Dice
- A dice roller for success pools and Chance Dice, available from every screen, with a roll history for the session.

### GM tools
- Generate a random Pokémon, or a chosen species, at a random or chosen rank, with Random or Optimized stats and a legal build.
- Edit the result, then send it to the Box, export it, or copy it as text.

### Backups
- Export a single Pokémon, the trainer or the whole save as a `.json` file, and import it on another device.
- A reminder when the save hasn't been backed up for a while.

## How it's built

- **React 19**, **TypeScript** and **Vite**, with **React Router** for navigation.
- **Game data** comes from the community [Pokérole Dataset](https://github.com/Pokerole-Software-Development/Pokerole-Data), included as a git submodule. A build script checks it, fixes known errors in it, and turns it into the small JSON files the app loads.
- **Rules as data:** every rule value lives in one place (`src/rules/`) as a named constant with its corebook page, so a rule change is a one-line edit. A lint rule forbids bare numbers in the game logic.
- **Saving:** the save is one IndexedDB document, checked against a **zod** schema on load. Changes made in another browser tab are detected, and a save that can't be read is never overwritten without the player's say-so.
- **Testing:** 700+ tests with **Vitest** and **Testing Library**. They include a sweep that generates every Pokémon at every rank and checks each result against the rules.
- **Deployment:** GitHub Actions pulls the latest dataset every night. It publishes to GitHub Pages only if the tests and the build still pass.

PokéTool was developed with the help of Claude Code.

## Credits

- Game data and sprites: the [Pokérole Dataset](https://github.com/Pokerole-Software-Development/Pokerole-Data), maintained by Willowlark and its contributors. The sprites are the Pokérole corebook's art.
- Pokérole is created by the Glee and the Pokérole Team.
- Pokémon is © Nintendo, Creatures Inc. and GAME FREAK inc. PokéTool is an unofficial fan project.
