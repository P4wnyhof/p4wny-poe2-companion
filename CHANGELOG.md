# Changelog

## 0.16.24

### Campaign
- **Act VI, Doryani's Dream:** defeat Doryani, the Prodigium and his chosen (with a picture and a tip: Doryani and his chosen use both lightning and fire, starting with lightning, and do not walk into the lasers from the red pillars, they do major damage; it ends with the usual Recommended Resistances line, with lightning and fire badges), then talk to Doryani in his cocoon (ticks when he says "Death... where are you?", and that also ticks the fight), then go back to the Corrupted Expanse (ticks when you enter it).
- **Act VI, Asala's Dream:** an optional step to go down the stairs and choose a unique reward from Kaladi, the Water Priestess (with pictures), then defeat Asala, the Divine Sekhema (with a picture), then talk to her in the cocoon (with a picture; ticks when she says "Where... am I?", and that also ticks the fight), then travel back to the Corrupted Expanse (ticks when you enter it).
- **Act VI, the Corrupted Expanse:** one stop for the whole area. After talking to the Hooded One, one step counts the three dream encounters in any order: "Defeat and save Doryani, Asala and Tavakai" goes 0/3, 1/3, 2/3, 3/3 as each is freed (with the picture of each dream's entrance). When all three are done, use the Waypoint to travel to the center and talk to the Hooded One, then enter Oriana's Dream (ticks when you enter it, and counts as having talked to him). In Oriana's Dream: talk to Oriana, then defeat Oriana, the Fractured (with a picture and a tip: physical and cold damage, she teleports through portals; it ends with the Recommended Resistances line, with a cold badge). She drops a Book of Specialisation (+2 Weapon Set Passive Points, with a picture): using it ticks that step and counts as having defeated her. Then continue through the broken glass window towards the Domain of the Beast (with pictures; ticks when you enter it, and it is a stop of its own). In the Domain of the Beast: find and enter the Loose Membrane (with a picture; ticks when you enter the Nexus of Nightmare, which is a stop of its own, where one counted step, "Find and enter the stairs leading downward, three levels in all", goes 0/3 to 3/3 as you go down (a click adds one), with a picture of each level), then enter the Loose Membrane there (with a picture), then "Fight the beast in its den" (with a picture of each phase and a tip split into three phases: in the first, a beam of blood sweeping from your left to your right, which you can survive by standing on the leftmost part of the platform and rolling left; in the second, mainly physical damage with lightning, fire and cold as secondary: a cone attack (stand at its very edge), then it turns into a ball (walk clockwise inside the safe circle and avoid the projectiles), then another cone attack; the third does physical and lightning damage). Fight tips now show damage types with the same kind of icon as the resistances (a sword for physical), have the phases as small headings, and highlight keywords. The Den of the Beast is part of the same area in the game log, so the stairs and the Loose Membrane are ticked by hand; defeating the beast ticks by itself when the Hooded One says "And so at last... it is done!" (and counts the stairs and the membrane as done)), then "Speak to Doryani" and "Travel to Utzaal" (an option in his menu, with a picture), which ticks when you arrive in The Ziggurat Refuge, the town of the endgame (a stop of its own), where you talk to Doryani, follow the party down the stairs, then talk to Doryani again for a Book of Specialisation (each with a picture; the book step ticks when the points arrive), then use the Map Device, and a last step that says you have reached the endgame, as a card of its own with a gold laurel wreath, both in the "Next step" card and in the list of steps (tick it to see one more card, with a clock, about what the helper can still do for you in the endgame, with a badge for each function (a bell, a clock, a magnifier, a coin, a sparkle) and each one highlighted: reminders to check vendors every 5 levels, the Timer, the Regex tab, the market checker (Prices) and news on endgame functionality; any text can highlight a keyword with {hl:...}). A step can now be given this look with "finale": true in route.json. Going back to the Corrupted Expanse brings you back to this stop. Doryani's Dream, Asala's Dream and Tavakai's Dream are stops of their own.
- **Act VI, Tavakai's Dream:** defeat Tavakai (with a picture and a tip: physical damage, and do not stand in one place because he slams the ground for big area damage). Then free Tavakai from his dream (with a picture; ticks when he says "Tukohama... save me from this place...", and that also ticks the fight), then travel back to the Corrupted Expanse (ticks when you enter it).
- **New tab: EndGame**, after Act VI. First stop, the Precursor Tower: travel to it on the Atlas (the tower with the quest marker; ticks by itself when you enter the map), defeat the map boss, walk up the path past the boss arena to Doryani and activate the tower (a tablet drops and the endgame quest progresses; with a picture). Then enter the Ancient Gateway from the Atlas (Legacy of the Precursors), with a picture of each. The Ancient Gateway's in-game name is not confirmed yet, so that step may need ticking by hand. The EndGame has no "Campaign complete" line at its end, since more steps will be added.
- **Finished the campaign, then visited Kingsmarch (to sell, say): the Campaign tab no longer sends you back to Act IV.** Once you have reached the end of Act VI, the old towns (Kingsmarch, the Refuge) are only visits and your position stays in the EndGame. A position already pulled back to Kingsmarch is put back on the Refuge at start-up.
- **"Everything here is done" at the end of Act VI** now says what to do next: "Head to EndGame: Travel to the Precursor Tower".
- **EndGame: the whole quest line "Legacy of the Precursors"** is laid out, from the community databases (poe2db, th.gl): the Ancient Gateway (four levers, central platform, Precursor Beacon), the Burning Monolith, the Western and Eastern Gateways with their Enigma Chambers (Precursor Separator, Count Geonor, Precursor Refiner, the Doryani fight, a Crisis Fragment from each), the Sealed Passageway and the Arbiter of Ash, the Origin Tower with the Patriarch and Matriarch Halls (Phyx and Phya, the Origin Spark and Cradle), the Precursor Reactor and the Origin Core, the Arbiter of Divinity, and the way back to the Refuge. Only the Precursor Tower part is checked in the game; the rest says so on each step ("not checked in the game"), and the zone names are the quest's own wording, so a step that does not tick by itself can be ticked by hand.

## 0.16.23

### Campaign
- **Ngakanu:** a picture of the entrance to the Heart of the Tribe on the "Navigate maze" step, and a new optional step to save Kaimana (with a picture). The boss is now spelled "Tavakai", as the game does. "Defeat Tavakai (3 phases)" (it said "Kill") has pictures of all three phases, a hint on finding him and a short fight tip with the three resistances. After it, the way on from Ngakanu: talk to Tavakai (with a picture), go back to Kingsmarch to talk to the Hooded One and Sekhema Asala (with pictures), talk to Kaimana and Tavakai on the ship, then talk to Makoru on the ship to sail to Oriath, the next act (with a picture; the quest list also offers a Tribal Medicine side quest, "Travel to Whakapanu Island", which we think is optional). These are Kingsmarch errands like the other sailing steps
- **Act V starts:** Oriath Harbour now has steps: talk to Makoru, talk to the Hooded One and the Stranded Man, Cedrus (all with pictures), then find The Hideaway with Cedrus. The rest of the act still fills itself in from your game log
- **Heart of the Tribe is part of Ngakanu.** The game logs the arena where you fight Tavakai as its own zone, "Heart of the Tribe", which the guide did not know, so after going there from Kingsmarch the card still thought you were in Kingsmarch and offered the wrong next step. It now counts as Ngakanu, and the next step is Defeat Tavakai
- **Act V, Plaza of Patrons and The Hideaway:** in the Plaza of Patrons, take the Waypoint as you come out of the ladder; then teleport back to The Hideaway and talk to Elwynian, who gives you the Mysterious Vial (+5% Maximum Life, with pictures); then teleport back to the Plaza of Patrons. Drinking the vial ticks the Elwynian step (his thanks only suggests it), and going back to the Plaza ticks the last one.
- **Act V, Cradle of the Nine:** an optional fight: Rector Austerus (with a picture), then find your way through the temple to the Arena and talk to Essie, the Missing Child (the guide suggests that step when she speaks), then defeat her and her helper, then speak with Innocence and the Hooded One, then proceed to The Procession Hall (ticks when you enter it); in The Procession Hall: fight your way through the castle and defeat Nero, Pontifex of Utopia, then enter Noble Terraces (ticks when you enter it), then, with an optional step to activate the bells for various currency drops, fight through the terraces and defeat the Zealot, then pull the Lever, then go down the stairs and enter Square of the Saviour (ticks when you enter it), where you talk to Elwynian, the Hooded One and Doryani, then fight your way through the square, then find and kill Tiberius, the Fervent Martyr, then defeat Lumerius, the Saviour (with a tip: big physical area damage; in the second phase he refills his health, transforming, and uses many pattern-based area attacks: watch the floor and where he points his arms). Entering All That Remains (the Act VI town) ticks the Lumerius step, since you only get there by defeating him. In All That Remains, the steps are to talk to the Hooded One, then take Lumerius's Loot, then enter Corrupted Expanse (ticks when you enter it), where you talk to the Hooded One (ticks when he says "Oriana... you fool") and then enter Doryani's Dream (ticks when you enter it), where you talk to the Hooded One again.
- **Act V, Cradle of the Nine:** the first step: summon Cedrus (with a picture). Cedrus speaking there suggests the step as done.
- **Act V, The Undercroft:** the first main step is now to look for the exit to the Cradle of the Nine (with a picture). It ticks itself when you go in, and the Cradle of the Nine is now a stop of its own.
- **Act V, The Undercroft:** a rare monster fight, a big spider (with a picture). We think her pit blocks the way forward. Its name is not known yet.
- **Act V, The Undercroft:** a Conquerors of Wraeclast league step: summon Varric next to the Waypoint (optional, with a picture), then the main step: look for the exit.
- **Fixed:** the "Before you move on: anything missed?" box no longer lists a step the log ticks a moment later (for example, a boss the next area proves you defeated). It now drops it, and closes itself if nothing is left.
- **Act V, Estate of the High Templar:** once Siro is defeated, go through the opening to The Undercroft (with a picture). Going in ticks the step and counts the Siro fight as done; The Undercroft is now a stop of its own.
- **Act V, Estate of the High Templar:** once all the busts are placed, defeat Siro, The Tortured Beast (with a picture and a tip: once his life is low enough, he shoots out dangerous, growing bloody circular saws; he also powers up and stomps for a big blast under him, so stay far away).
- **Act V, Estate of the High Templar:** an optional mantle that drops a Gemcutter's Prism (with a picture).
- **Act V, Estate of the High Templar:** place each bust on its matching plinth (with a picture of Speratus' and Gallio's plinths).
- **Act V, Estate of the High Templar:** search the estate for 4 busts; the four are the Bust of Speratus, the Bust of Gallio, the Bust of Maxarius and the Bust of Voll (with pictures).
- **Act V, Estate of the High Templar:** a first step there: talk to Elwynian (with a picture). Elwynian speaking there suggests the step as done.
- **Act V, Fallen Estates:** the main step: find and enter the Estate of the High Templar (with a picture). It ticks itself when you go in, and the Estate of the High Templar is now a stop of its own.
- **Act V, Fallen Estates:** an optional quest: click Valora's Diary (with a picture), which starts "Locate the Den of Pleasure".
- **Act V, Fallen Estates:** an optional set of stairs next to a Checkpoint, with a lore book, a rare monster and a rare chest (with a picture).
- **Act V, Fallen Estates:** a first step there: fight your way to the gate, then summon and talk to Cedrus and Elwynian (with a picture). Elwynian speaking there suggests the step as done.
- **Act V, Gardens of Cecilia:** fight your way to the entrance of the Fallen Estates (with a picture). It ticks itself when you go in, and the Fallen Estates is now a stop of its own.
- **Act V, The Hallowed Tombs:** the main step: find and enter the Gardens of Cecilia (with a picture). It ticks itself when you go in, and the Gardens of Cecilia is now a stop of its own.
- **Act V, The Hallowed Tombs:** an optional side trip: find the Sanguar Tomb, then activate the Blood Basin and defeat the Sanguar Acolyte (with pictures). The Acolyte speaking suggests the second step as done.
- **Act V, The Hallowed Tombs:** a Conquerors of Wraeclast league step: summon Varric (with a picture). It is optional and hidden when the league steps switch is off.
- **Act V, Eternal Pantheon:** fight your way to the entrance of the Hallowed Tombs (with a picture). It ticks itself when you go in, and The Hallowed Tombs is now a stop of its own.
- **Act V, Eternal Pantheon:** speak with Innocence (with a picture). It ticks itself when she answers you.
- **Act V, Eternal Pantheon:** the Eternal Pantheon is now a stop of its own (going in ticks the Plaza step). First step: find the Temple of Innocence by summoning and following Cedrus and the Hooded One near the entrance (with a picture). Their talk suggests the step as done.
- **Act V, Plaza of Patrons (second visit):** teleport back to the Plaza of Patrons after the Book of Specialisation (ticks itself), then find the entrance to the Eternal Pantheon (with a picture). The guide now tells the two visits to the Plaza apart.
- **Act V, The Hideaway:** talk again to Cedrus to receive the Book of Specialisation (two Weapon Set Passive Skill Points, with a picture). Using the book ticks the step.
- **Act V, The Hideaway:** talk to Cedrus after returning with Veronica (with a picture). Cedrus speaking there suggests the step as done.
- **Act V, The Grand Arena:** loot Veronica, Cedrus's blade, and return to The Hideaway (with a picture). Going back to The Hideaway ticks the step.
- **Act V, The Grand Arena:** defeat Thrax, Cyclops of Trarthus (with a picture).
- **Act V, The Grand Arena:** find and enter the Arena (with a picture).
- **Act V, The Grand Arena:** an optional event: Cassius, the Wounded, from whom you can take items (with a picture).
- **Act V, Plaza of Patrons:** summon and talk to Cedrus near the entrance to The Grand Arena (with a picture; Cedrus speaking there suggests the step as done), then enter The Grand Arena. Entering ticks the step, and The Grand Arena is now a stop of its own.
- **Fixed:** a "talk to" step you do back in a town (like this one) is no longer suggested on your first visit there, before you have been to the zone it follows from.
- **Act V, The Cisterns:** a last step: exit through the ladder to the Plaza of Patrons (with a picture). It ticks itself when you get there, and the Plaza of Patrons is now a stop of its own.
- **Act V, The Cisterns:** one step to search the Cisterns for the cause of the blockage and defeat the Vermin Lord, a fight you cannot skip (with a picture). Tips: keep going until you see rats, then you are on the right path; stay close to the Vermin Lord, or the rat swarm hurts you a lot over time.
- **Act V, The Cisterns:** an optional rare fight, the Ravenous Mimic, at a spot called Obscure Filth (with a picture).
- **Act V, Slums of Theopolis:** a fight in the orphanage on the way, Ursea, Matron of the Slumborn (with a picture): where she is, what she dropped for us (unverified) and what she does. The entrance to the Cisterns is soon after her (with a picture); going in ticks the step, and The Cisterns is now a stop of its own.
- **Act V, Slums of Theopolis:** an optional rare fight, Constance, Disgraced Nun (two pictures), with the modifiers shown on her health bar.
- **Act V, Slums of Theopolis:** a first step there: find the entrance to the Cisterns.
- **Act V, The Hideaway:** after the three talks, a step to go out the back and enter the Slums of Theopolis (with a picture). It ticks itself when you get there.
- **Act V, The Hideaway:** The Hideaway is now its own stop (the Act V town). Going in ticks the step for it, then talk to Cedrus, the Hooded One and Elwynian (with pictures).
- **Act V, Oriath Harbour:** a step to find The Hideaway with Cedrus after the fight with Odyg (with a picture).
- **Act V, Oriath Harbour:** a step to defeat Odyg, the Watch Sergeant (with a picture). He blocks the way to The Hideaway; we think you have to kill him to continue, but we are not sure.
- **Act V, Oriath Harbour:** a new optional step for the Locked Trunk on the ship (with a picture). It is locked, and we do not know yet how to open it.
- **Fixed: the overlay stopped working after an update.** If your saved progress pointed past the end of the zone list, the window showed up empty and the compact, full and circle buttons did nothing. It now fixes itself on start.

### Prices
- **Choose the rarity to search for.** The price check filters for gear now have a **Rarity** picker (Same as item, Any, Normal, Magic, Rare, Unique, Not unique), so you can, for example, look up what a unique item's base sells for as a rare, or search every rarity at once. It starts on the item's own rarity, as before, and it carries into 🔔 alerts
- **Fewer trade site bans.** The trade site bans you for a while (up to half an hour) if you search too fast. The price check now: waits a moment before the automatic search, so checking several items quickly sends one search, for the last item; shows the earlier answer when you check the same thing again within 3 minutes (the Search button always asks again); counts requests the moment they are sent, keeps one below each limit and reads the site's own count, so use from a browser tab or another tool on the same connection is noticed; and remembers a ban and the recent requests when you restart the app
- **Magic rings, amulets and other gear can be price checked again.** A magic item is copied with its full name ("Lazuli Ring of the Goliath"), which the trade site does not know as a base, so searching it ended in "Unknown item base type". The price check now finds the real base ("Lazuli Ring") from the trade site's own list and searches by that

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.22

### Campaign
- **Kingsmarch full view is one history in the order you did things.** Back in Kingsmarch, the list now shows its first-visit steps (Ange, hideout, Dannig, sail to Shrike Island) and then each later trip back (Tujen's rewards, sailing on, the Hooded One), ticked as you go, with the current step marked. Before, the newest trip was listed above the first visit, which made the order look wrong. Also, the card no longer offers the first-visit "talk to Makoru and sail" step again once you are past it
- **No more being sent back to a zone you already finished.** After you finished a zone and went back to town, the card could keep saying "head to" that zone, because the last "Teleport back to town" step was never ticked (the game log cannot prove it). It happened in Act 2 (for example Mawdun Mine) and in Acts 1 and 3; the app now points you on to the next zone instead
- **Clearer labels on tips, in every act.** Tips for finding your way start with a bold "Pathing:" (or "Pathing to Rudja:" for a boss or place), and fight tips with a bold "Fighting <name>:" with one bullet per tip, instead of little icons. This now covers the older boss tips in Acts 1 to 3 too. The fight tips for Diamora and the Scourge of the Skies now show on their boss step
- **Resistances at a glance.** The newer fight tips (Krutog, Captain Harlin, Torvian, Benedictus) end with a bold "Recommended Resistances:" line, and a "Boss Resistances:" line where a source gives them, each with a small badge drawn in the style of the game's resistance icons (flame, snowflake, bolt, swirl) and just the percentage next to it, no element name (a "~" means about; 40–50% each is the guide's advice for this act)
- **Kingsmarch errands show up again.** After a trip out (for instance Dannig and the Verisium Spikes from Journey's End), teleporting back to Kingsmarch said "Everything here is done" and sent you straight back. The route lists Kingsmarch twice, and the errand was only shown in the first one; now it shows in both
- **No more being sent to Plunderer's Point.** After Journey's End the card said "head to Plunderer's Point", which is an optional side area you reach by sailing and which isn't on the map until you have the Torn Map Pieces. The card now skips it and points on to Arastas, with a new step to talk to Makoru on the ship and sail there (with a picture of Arastas on the sailing map)
- **Arastas:** two pictures for the first step (Missionary Lorandis, and the chapel steps after talking to him), and his name is spelled the way the game does (it said "Missionari"); the step now reads "Talk to Missionary Lorandis → Follow him → On the way out destroy the shield by hitting it"; short tips for finding and fighting Torvian, and the step now reads "Fight your way through the city → Kill Torvian → Enter Excavation". The "from the wiki, not tested by us" note is gone from the tips; a picture of the Evening Bell, and the bells' rewards are corrected: the Evening Bell gives 3 Exalted Orbs and the Morning Bell 3 Regal Orbs (it said 3 Regals each); a picture of the gate into The Excavation, on the Torvian step and on "Enter The Excavation"
- **The Excavation:** the boss step now reads "Find and kill Benedictus", with a picture and a short fight tip (earth pillars, boulders, the rock maze, and Lightning Resistance); a new step after Benedictus: continue past the arena through the stone gateway, with a picture; and a picture for talking to the Hooded One. The Hooded One then has to be visited again in Kingsmarch (a new step, with a picture), and the sail to Ngakanu is now a Kingsmarch errand: talk to Rhodri on the ship, with pictures of him and of Ngakanu on the sailing map
- **The step card names the right town.** If you had another act open (say Act 1) while playing Act 2, "Teleport back to town" read "Teleport back to Clearfell Encampment", which is the Act 1 town. Now the card always uses the town of the act you are in
- **The "head to" line now says how to get there, not only where.** It can say "talk to Makoru on the ship and sail to Kedge Bay", "use the Desert Map → travel to Mawdun Quarry", "go back to The Ardura Caravan, then use the Desert Map → travel to Traitor's Passage", "teleport to Jungle Ruins", or "take the Waypoint to The Grelwood" (for a zone you have already been to). Where the route has no special way, it still says "head to"
- **Eye of Hinekora:** the first step, talking to Matiki, now says he is by the well inside the Eye of Hinekora (not in Kingsmarch), with a picture, the Navali step at the altar has a picture of where she stands, and the way into the Halls of the Dead has a picture
- **Halls of the Dead:** pictures of the three Blank Tattoos (Tawhoa, Tasalio and Ngamahu) on the Trial of Ngakanu step, and a picture of Yama the White, and a hint and a picture for the way on to Trial of Ancestors (keep going forward, behind Yama's arena)
- **Kedge Bay:** pictures of the Dead Man's Chest (next to a checkpoint) and of the entrance to Journey's End, and a new optional step for the rare Bloated Anchorman at Tidal Cay (no guaranteed drops), with a picture
- **Journey's End:** a picture of Tujen for the first step, "Talk to Tujen"
- **Journey's End:** pictures of Captain Harlin, the Portal back to the start, Freya Hartlin (twice), Dannig and the Verisium Spikes, plus short tips for finding and fighting Captain Harlin; the Krutog tips are shortened the same way; the step after Dannig now says to talk to Freya and use the Verisium Spikes on the statues; the Omniphobia step now reads "Defeat Omniphobia", with a picture and the few things the guides say about the fight; the last step now says to teleport back to Kingsmarch and talk to Tujen to receive rewards, including the Mist-shrouded Tome (+2 Weapon Set skill points), with pictures. The 2 skill points are listed there, where the game gives them, and the step ticks itself from the game log when you receive them
- **Trial of the Ancestors:** the first step is now "Talk to Hinekora and Navali, then click Navali a second time to claim the permanent buff", with a picture. The separate "Choose tattoo" step is gone, since the choice is made there; its rewards moved onto this step, and it now ticks itself when the log shows the 2 skill points. The last step there, sailing to Kedge Bay, is now a town errand, so once you have finished the Trial the app points you on to Kedge Bay instead of back into the Trial (which you cannot re-enter)
- **Isle of Kin:** pictures for the Flayed Sailor step (the Torn Map Piece that drops by the boat) and for the way into Volcanic Warrens
- **Volcanic Warrens:** pictures of Krutog, Lord of Kin, and of the cage to click afterwards, steps to go back to the ship, talk to Matiki and then to Makoru to sail to Eye of Hinekora (instead of teleporting to Kingsmarch), plus fight tips on his step: what damage he deals and how to dodge his attacks, including the change at 80% life (from two boss guides)

### Prices
- **Hover a listing in the price check to compare it with yours.** Pointing at one of the cheapest listings shows two cards side by side: your item on the left (green "YOUR ITEM" bar) and the listing on the right (gold "THIS LISTING" bar), each with its picture, name and base, stats, requirements and mods in the game's colours, whether it is corrupted, and (for the listing) the seller and the price. The old plain-text tooltip is gone. The mods and DPS you searched for are marked in gold on both cards (a search for total elemental resistance marks every single resistance)
- **Pin the price check open.** A new 📌 button in the price-check window keeps it open when you click elsewhere (into the game, say), so you can compare listings at your own pace. It stays pinned until you click it again, press Esc or close the window; unpinned, it closes on losing focus as before
- **Item pictures show up again** in the Prices tab and the price check. poe.ninja moved its pictures to a new address (assets.poe.ninja), which the app did not allow, so every item showed two letters instead of its picture.
- **Weapon price checks no longer find nothing by default.** A weapon with "increased Critical Hit Chance" searched the wrong version of that stat, so the trade site found no listings at all, and the added damage lines were searched on top of the weapon's DPS (which already counts them). Now when the trade list has two stats with the same name, both are searched ("any of these"), and the DPS covers the added damage. A test sword that used to find 0 listings now finds 266.
- **Item alerts: get a notification when something you want is listed.** In the price check window press **🔔 Alert me**, optionally set a top price (in Exalted, Divine or Chaos), and the app re-runs that search in the background. When a new listing appears you get a Windows notification, a message over the game and a beep. Manage them in **Prices → 🔔 Alerts**: see what each one last found, pause, remove, open the search on the trade site, and pick how often it checks (1 to 15 minutes). It watches the cheapest listings, so a newly listed item only pings you if it lands among them

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.21

### Campaign
- **Abandoned Prison**: the "Kill mobs until Chapel Key drops" step now has a picture of the key.
- **Abandoned Prison**: the Chapel (Chapel Key, Forael and the Goddess of Justice) is now optional, as nothing we found says you need it to go on to Solitary Confinement. The Goddess gives a choice of +30% Life or Mana Recovery from Flasks, which replaces "Flask choice". The Chapel door is somewhere in the prison and its place changes each time, so there is a hint saying so.
- **Solitary Confinement**: after The Prisoner the last step now says to go back to the ship, talk to Makoru and sail to Isle of Kin (the Hooded One does not appear here), with a picture. It ticks itself when you arrive on Isle of Kin.
- **Abandoned Prison**: new optional step for the rare monster Veron, Eternal Vivisector, a picture for entering Solitary Confinement, and a picture of the Goddess of Justice and her two choices.
- **Shrike Island**: after the island, a new step in Kingsmarch says to talk to Makoru on the ship and sail to the Abandoned Prison. It ticks itself when you arrive there.

### Compact mode
- **The whole step card ticks the step.** In compact mode, the tips and text in the hover details did nothing when clicked. Now anywhere on the card ticks the step (text, tips, background and picture), and the picture no longer lights up its outline when you point at it.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.20

### Campaign
- **Kingsmarch**: new optional step to talk to Dannig if you found a Torn Map Piece, with a picture.
- **Shrike Island**: the last step now says to talk to both the Hooded One and Doryani, who appear once the Scourge is dead, with a picture.
- **Shrike Island**: tips for the fight with Scourge of the Skies: its hits are physical, listen for the slam warning sound, the rain of blood follows you, and small plaguelings chase you.

### Buffs
- **One icon for permanent buffs everywhere.** The two up chevrons from the compact-mode buff badge now replace the star on the Buffs button, the map markers, the map legend and the "Warn me about missed buffs" setting, and in the hover texts that mention the Buffs tab.

### Regex
- **Weapon types now keep only the weapons you pick.** Picking, for example, Wand and Staff together with the Spell skill levels used to highlight every wand and staff, with or without the mod. Now the mods are searched on every item (so armour and jewellery with them still show), and the weapons you did not pick are hidden. Picking weapon types without any mods still just highlights them. The same goes when you also pick things like resistances: those show on armour and jewellery as before. The Act presets are unchanged. Also fixed two overlaps: "Staff" no longer matches quarterstaves, and "Shield / Buckler" no longer matches every item with an Energy Shield mod.

### Vendor reminder
- **"Check vendors" no longer comes back.** After you pressed "Got it" (or "Don't remind me again"), the card for a level like 45 showed up again every time the app was started, because the game log repeats your last level-up. Each level is now announced once per character.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.19

### Campaign
- **Kingsmarch**: after the hideout, there is now a step to talk to Makoru on the ship and sail to Shrike Island. It ticks itself when you arrive there. Before, the guide just said "head to Shrike Island" with nothing to do for it.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.18

### Characters
- **Hiding a character can be undone.** The ✕ next to a character in the list used to delete its saved progress after a pop-up. It now just hides it, with no pop-up, keeps all its progress, and shows an **Undo** button. A new **Settings › Characters** screen lists your tracked and hidden characters, with **Restore** (progress included) and **Delete** (for good, with a confirmation). The list at the top also has a **Manage characters…** shortcut.

### Compact mode
- **The badges in the top bar are now buttons that take you somewhere.** The level, XP, buffs and copy-regex badges share one framed look, follow the Background opacity setting, and open their place in the app (switching from compact to the full window if needed): level opens your characters, XP opens the XP guide, buffs opens the ★ Buffs view, and copy-regex has a "Custom regex" button that opens the Regex tab. Their hover cards say what a click does. Only the text colour shows the state (green, gold or red for XP; green or gold for buffs), and the buffs badge now shows two up chevrons instead of a star. The level badge shows a medal and the XP badge the letters "XP" drawn as an emblem, and the window buttons (click-through, compact, collapse, minimise, quit) use the same framed look.
- **Clicking a picture ticks the step.** In compact mode, the pictures in the hover details of the next step did nothing when clicked. They now tick the step, like the rest of the card.
- **One-click copy for your regex.** Once you've picked something in the Regex tab, a framed "copy" button (two sheets with an R on them) appears in the compact window's top bar, next to the level, XP and buff pills. Click it to copy the search text, then paste it into the in-game search. The icon shows a ✔ for a moment to confirm. Hovering it shows the regex in a code box, with a "Custom regex" button that opens the Regex tab (switching to the full window first).

### Campaign
- **The Molten Vault**: new optional step for the Frost Cores. Pick one up, use it on a Stone Altar to clear a Molten Flow that blocks the path, then open the Gold Chest behind it. Includes pictures and a "finding your way" hint.
- **Utzaal**: removed the "Find & energise 6 Ancient Beacons" and "Open portal to Vaal Ruins" steps. The beacons are not in Utzaal or Aggorat, and nothing we found backs up the portal step.
- **Utzaal and Aggorat**: new optional steps for the idols (Golden Idol in a house in Utzaal, Exceptional and Elegant Idols in Aggorat), and for exchanging them with Oswald in town afterwards, with pictures.
- **Utzaal**: new optional step for the statue pedestal that drops an Inscribed Ultimatum when pressed, with a picture.
- **The Black Chambers**: the last step in town now says that after waking up in the Ziggurat Encampment you talk to Doryani, then Alva, then The Hooded One, with a picture.
- **The Black Chambers**: new last step, "Talk to Alva and choose Travel to Kingsmarch", with a picture. It ticks itself when you arrive in Kingsmarch.
- **Kingsmarch**: the "Talk to Doryani" step now says it is at the start of Act IV, with a picture.
- **Kingsmarch**: now two steps: "Talk to Alva" (with a picture), then "Follow Rog into the house to receive the boat charter" (with a picture).
- **Kingsmarch**: new optional step to talk to Tujen and accept his quest. Its rewards include a Book of Specialisation (2 Weapon Set Passive Skill Points), with a picture.
- **Kingsmarch**: the ship step now says to talk to both Makoru and Kanu and choose Whakapanu Island, with pictures. It ticks itself when you arrive on Whakapanu Island.
- **Whakapanu Island**: the "Enter Singing Caverns" step now has a picture.
- **Singing Caverns**: the Beckoning Clam step now explains how it works (it spawns monsters, then opens and drops the Humming Pearl) and shows what Rog pays for it: a Pearlescent Amulet with +7% to all Elemental Resistances. The step is now marked as worth doing, with pictures.
- **Singing Caverns**: the boss hint now says to follow the singing to find Diamora. The fight has two tips: her attacks are mostly cold (cold resistance helps, a Thawing Charm is suggested for freezing, stand near the arena entrance for her leaps), and below 60% life her song is a beam that slowly turns you to stone, so step out of it.
- **Singing Caverns**: the Hooded One step now says he appears once Diamora is dead.
- **The Black Chambers**: the "Talk to Doryani" step in town now says he is next to the portal gate, with a picture.
- **Aggorat**: the "Enter The Black Chambers" step now has a picture of the entrance.
- **The Molten Vault**: the Mektul step now says to pull the lever to open the Arena first, with pictures of the lever and the Arena.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.17

### Campaign
- **Red Vale**: after The Rust King, the last step now says to take the Waypoint to The Grelwood and free The Hooded One by interacting with the runes on the tree. It used to say "Teleport back to town".

### Playing with friends
- **Your friend's character no longer takes over yours.** In a party, their level-ups, deaths and rewards also show up in your game log, so the app switched to their character, showed their level and mixed up the progress. Anyone who joins or leaves your area is now recognised as another player and ignored; only your own character counts.
- If you ever see this still happening, tell us the first time it did: a friend is only recognised once they have been in your area.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.16

### Compact mode
- **Fixed the compact window growing wider and wider** on some computers (seen with Windows display scaling such as 125% or 150%). It now keeps the width you chose and only changes its height to fit.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.15

### Campaign
- **Picture on the Kill Viper Napuatzi step** in Utzaal.

### Game setup list
- **Fixed the menu paths**: life bar is Esc > Options > UI > Gameplay, screen shake is Esc > Options > Game > Feedback, cursor is Esc > Options > UI > Mouse, and the loot filter is Esc > Options > Game > Guidance.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.14

### Campaign
- **Picture of the golden beam to click** on the Summon Alva step in the Jungle Ruins.
- **No more trip back to town after summoning Alva** in the Jungle Ruins. That step came from the original guide data and no guide we checked lists it; she stays where you summoned her.
- **Removed the Jungle Grave step** in the Jungle Ruins. The Servi belt choice happens at the Ravaged Corpse in the Matlan Waterways, which the guide already had, so it was listed twice.
- **Infested Barrens**: the hint for finding the way to Chimeral Wetlands now matches the area (sand turning green; Sebastian points the way), plus a picture of the entrance.
- **Chimeral Wetlands**: pictures of the Temple of Chaos and Jiquani's Machinarium entrances.
- **Apex of Filth**: new step in town telling you what to do with the Temple Door Idol from the Queen of Filth: take it to Alva to open the way into the Temple of Kopec.
- **Jiquani's Sanctum**: picture of Zicoatl and three fight tips on the Kill Zicoatl step (dodge when he flashes red, get out of the red triangle, stay between the lightning beam lines).
- **Chimeral Wetlands**: new optional step for the Ritual Altar event, with a picture.
- **Chimeral Wetlands**: the Temple of Chaos hint now says that reading the Lost Temple Logbook in the Ravaged Camp marks it on your map.
- **Finding your way** hints for the Summon Alva beam and Gwendolyn's camp in the Jungle Ruins.

### Map and ticking
- **Map circles**: a zone gets its ✓ once every step that is not optional is ticked, not only when its pickups are. Before, Infested Barrens showed a ✓ after the rare boots even though steps were still open.
- **Side trips done early**: if you cleared the Venom Crypts before the Chimeral Wetlands, entering the Chimeral Wetlands now ticks its Venom Crypts steps for you.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.13

### Campaign
- **Picture of the entrance to Path of Mourning** on the Enter Path of Mourning step in Deshar.

### Compact mode
- **Scroll the optional steps too**: the optional card now has its own mouse wheel. Scroll over it to go through the area's optional steps (it says "2 of 3" when there is more than one); it stops at the ends. Scroll anywhere else to go through the main steps, which moves on to the next area when they run out, as before. Both cards stay on screen while you scroll.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.12

### Campaign
- **Titan's Sword** in The Titan Grotto: a new optional step with a picture for the huge sword in the fallen Titan, next to a Checkpoint. Guides say clicking it gives a random Rune.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.11

### Campaign
- **Talk to Zarka after the Heart of Keth**: once you have the Essence of Water, the guide now sends you back to The Ardura Caravan to talk to Zarka, who asks for it and pays you. Includes a picture of Zarka with his quest marker.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.10

### Finding your way
- **Buried Shrines**: the Choose Offering step now says where to find it (a statue room next to the Checkpoint by the entrance, with three golden urns), and that you can only take one, so pick the resistance you are short of.
- **Picture of the entrance to The Heart of Keth**, on the Enter The Heart of Keth step in Buried Shrines.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.9

### Finding your way
- **Keth**: the Kabala Clan Relic step now says to kill snakes as you move through, that the relic is a rare drop (and may also drop from snakes in The Lost City), and the Kabala step says where her Venom Pit usually is.
- **Torbik the merchant** in Keth, with a picture: an optional step for the travelling merchant in a wagon, in case you want to look at his stock.
- **Ninth Treasure of Keth** in The Lost City, with a picture: the step now says what it looks like, where guides place it (the Galleria), and that it drops a jewel.
- **Pictures of the entrances to The Lost City and Buried Shrines**, and a tip on the relic step for when you die before picking it up: leave and come back to a fresh Keth, or look in The Lost City.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.8

### Campaign
- **Pictures for "Stairs up, search checkpoint area"** in The Halani Gates: the Stairs you take up after Jamanra, and the Checkpoint at the top.
- **Picture of the entrance to The Bone Pits** in Mastodon Badlands.
- **Back to the caravan after Jamanra**: after the Checkpoint in The Halani Gates, the guide now sends you back to The Ardura Caravan to talk to Zarka (Asala says the sandstorm is sorcery) and then to use the Desert Map to travel to Mastodon Badlands.

### Compact mode
- **Buffs of this act at the top**: a small "★ 3/7" next to your level shows how many of the act's permanent buffs you have. Hover it for what it means and for a list of any you passed without ticking, with the zone each one was in. It turns green when you have them all and gold when you may have missed one.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.7

### Campaign
- **Getting to Jamanra** in The Halani Gates: the Jamanra step now shows where to find him (the far end, past the gate Asala opens) and has fight tips: keep out of the tornadoes and the sandstorm, expect him to flee at around a third of his health, and bring Lightning resistance.
- **Picture for "Summon Asala"** in The Halani Gates, showing the spot where you call her to open the gate.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.6

### Campaign
- Pictures on the **Enter Cemetery of the Eternals** step, the **Talk to Lachlann the Lost** step, the **Tomb of the Consort** step, the **Open the Memorial Gate** step, the **Exit to Hunting Grounds** step, the **Enter Freythorn** step, the **Enter Ogham Farmlands** step, the **Enter Ogham Village** step, the **Enter The Manor Ramparts** step, the **Enter Ogham Manor** step, the **Geonor** boss fight (the lift down, the arena and the fight) and the **Talk to The Hooded One** step that takes you to Act II, the **Talk to Zarka** step, the **Rathbreaker** boss step in the Vastiri Outskirts and the **Use the Desert Map** step in The Ardura Caravan.
- Pictures of the **Enter Mawdun Mine** entrance in Mawdun Quarry and of **Risu's cage** in Mawdun Mine.
- A picture of the **Enter The Halani Gates** step in Traitor's Passage.
- A fight tip on the **Kill Rudja** step: how to dodge her charge, and that her attacks are fire.
- New optional step in Mawdun Mine: **summon Varric** at the mine entrance (a Conquerors of Wraeclast league step), with a picture.
- New optional step in Mawdun Quarry: the rare monster **Rashida, the Beast Driver**, on the way to the mines, with a picture.
- New optional step in The Ardura Caravan: **talk to Varric** to move the Conquerors of Wraeclast questline along. It only shows with the league steps switched on, and has a picture.
- New optional step in the Vastiri Outskirts: a **camp with a Checkpoint and a gold chest**, with a picture.
- Two new optional steps in the Cemetery of the Eternals: **summon Varric** in the Mausoleum of the Praetor (ticks itself when the Eternal Blood Basin shows on your map), then **go to the Eternal Blood Basin**, with a picture.

### Fixes
- **Traitor's Passage:** landmarks for finding the way now also show on the first step (the Ancient Seal door), and the Balbala step has a tip for her poison gas.
- **Back in the caravan after Mawdun Mine:** the guide sent you straight on to Traitor's Passage. It now first asks you to talk to **Sekhema Asala and Risu** in The Ardura Caravan, then to **use the Desert Map to travel to Traitor's Passage** (with a picture).
- **The Ardura Caravan:** the steps said to enter the Halani Gates first. They are shut at that point, so the route now goes straight from the Desert Map to **Mawdun Quarry**, and the Halani Gates step is gone from the caravan (the route reaches them later, as before).
- Going back into the **Mausoleum of the Praetor** or the **Tomb of the Consort** (for example by Portal after a trip to Clearfell Encampment) no longer leaves the guide showing Clearfell Encampment. They now count as part of the Cemetery of the Eternals.

### Finding your way
- **Landmarks on the steps.** The tips from **Guides → Finding your way around** now also show on the step they belong to: hover a step in compact mode (or look at it in the list of steps) and you see, for example, where to look for the boss, the entrance or the item, marked with a 🧭. Zone-wide advice ("The way through") sits on the zone's first step, and "The boss" on the boss step. All 99 landmark lines are on a step.

### Compact mode
- **Smaller step cards.** The next-step card and the optional card now use the same short layout as the full window: the label, the rewards and how it gets ticked share the first line, and an optional step's rewards sit beside its "Worth it" note. The zone's level advice joins the zone's line. A typical screen is about 40% shorter. Hovering a step still opens its picture and tips.

### Conquerors of Wraeclast league
- The league’s steps (Varric’s quests, the army and its battles) are now kept apart from the main questline. A new switch under **Settings → Notifications**, **Conquerors of Wraeclast league steps**, leaves them out of the route completely, so a player in another league never sees them or has them count towards progress. It is on by default.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.5

### Campaign
- New optional step in Clearfell Encampment: after winning the Forest Outpost, **hire soldiers from Renly** for your army.
- **Snooze optional steps.** Every optional step has a **Snooze** button, in the full window and in compact mode. A snoozed step is not ticked and stays in the list (dimmed, with a **Wake** button), but it stops being offered as your next step. It is remembered for that character.
- The **Find Una** step in The Grelwood has a picture.
- Another optional step there: **plan and attack the Corrupted Hamlet**, the next battle Varric finds for you.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.4

### Campaign
- Two more optional steps for the battle at the **Forest Outpost**: win it (kill enough soldiers, then the rare officer Tormund), then loot the chests and talk to Varric, who asks you to meet him back in Clearfell.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.3

### Campaign
- The **Enter Grim Tangle** step in The Grelwood has pictures of the way in and of the Waypoint inside.
- The **Enter The Red Vale** step has a picture of the Waypoint inside.
- New optional step in The Grelwood: **open the Supplies chest** for Varric’s quest A Call to Arms. It is only suggested from the game log, never ticked on its own.
- Two optional steps in Clearfell Encampment follow the Supplies chest: **hand the Supplies in to Varric** (next to Una), then **set up a battle plan and attack the Forest Outpost** with the new army feature. Both belong to the Conquerors of Wraeclast league.
- Fixed: ticking a “Enter X → take the Waypoint → go back” step while you are in X now moves you to X at once. Before, the card kept showing the zone you had left (for example Gerung in the Grelwood while you were in the Red Vale) until the next zone change.
- Fixed: the **optional step card** no longer shows the Grelwood’s optional steps while you are away in the Grim Tangle for its Waypoint. They come back once you are back in the Grelwood.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.2

### Campaign
- The **next step card also shows the next optional step** in the area (dashed, marked “Optional here”) under the next required one, so a worthwhile gem is no longer hidden until the required steps are done.
- New optional step in Clearfell: **free Varric** from the prison wagon by the first Checkpoint. He gives you the quest A Call to Arms (Gather Supplies), part of the Conquerors of Wraeclast league. It ticks itself from the game log.

### Regex
- The vendor regex now has **Sword**, **Axe**, **Dagger**, **Claw** and **Flail** under Weapon / base types, so Duelist and Shadow weapons can be searched for.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.1

### Characters
- A **new character is picked up straight away**. The game log names a character when it levels up, dies or gets a reward, and the app now uses all three. Before, a first death in The Riverbank went unnoticed.
- If you start the app after beginning a new character, it asks whether to start tracking them, as it already did when it was running.
- A new character no longer shows the previous one’s level.

### Smaller downloads
- The screenshots on route steps are smaller (about 40% less), and look the same in the app.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.16.0

### Guides
- The Tips tab has moved into **Guides**, with a tab each for Fundamentals, Finding your way around, and Game Settings Recommendations.
- Build creators and classes are each a row you flip through with arrows.
- Your class comes first, then Shadow, Duelist and the rest by popularity.
- Creators’ specialties are easier to read.

### See-through overlay
- The opacity setting, now **Background opacity**, only fades backgrounds. Text and icons stay solid, so you can read them over the game.

### Prices
- The two ways to price check are clearer, with the keys drawn out.
- **Ctrl+C** is now listed under Hotkeys in Settings.
- **⤢ Full** no longer looks selected.

### Campaign
- In a wide window, the map uses the full height beside the steps.
- The act you’re in is marked by its pulse alone, so it isn’t mistaken for the act you’re looking at.
- The “Watching Client.txt” line is gone. You only see a message there if the app can’t read the game log.
- Tab names are easier to read.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.15.1

### Steps in each zone
- “Power-ups here” and “Route steps” are now one numbered list, **Steps here**, in the order to do things and ending with where to go next.
- Steps you can skip are labelled **Optional**.
- Finished steps shrink to one line. Point at one to see its details.
- The list stays open when you finish a zone.
- Fixed steps listed in the wrong order in Cemetery of the Eternals, Deshar, Singing Caverns and Ngakanu.

### Layout
- The **Next step** card takes up less room in the full view.
- The map is never taller than 45% of the window.
- **Buffs in act** is back above the map.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.15.0

### Build guides
- A new **Guides** tab with links to build guides from well-known creators.
- Builds for each class, with your character’s class highlighted.
- Shortcuts to starter builds and the tier list.

### Tips and settings
- **⚙ Settings** is grouped into sections you can open and close.
- The switches for pop-ups and hints have moved from the Tips tab to Settings, under **Notifications**.
- **About** is now the last section in Settings, instead of its own tab.
- “poe.ninja” is now **Price Data Source**.
- “New to PoE2?” is now **Fundamentals**.
- “Recommended Game Settings” is now **Game Settings Recommendations**.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.14.1

### Speedrun timer
- Compact mode now shows your timer once you start a run, and keeps your time up after you stop.
- Hide it with **✕**, and bring it back from the Timer tab or Settings.
- The timer buttons have a gold outline and gold icons.

### Permanent buffs
- The **★ Buffs** view has a card for each act, and an act with everything collected folds away.
- What you have collected is clearly separate from what is still to get, and you’re told when you’ve passed a zone without ticking its buff.
- The act’s buffs now sit under the map, as **Buffs in act**, in text that’s easier to read.

### Map
- Zones no longer shrink in a small window: the map scrolls instead.

### Smaller changes
- The top bar shows your character’s name and level. The ascendancy is in the drop-down.
- The About tab says who develops the app.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.14.0

### A new icon
- The app has its own compass icon: in the taskbar, the system tray, the top corner and the collapsed view.

### XP and level
- Hover the XP badge to see how it’s worked out.
- Compact mode shows your level next to it.

### Easier to find things
- A new **About** tab: what the app does, credits, checking for updates, and **How EXP is calculated** (which replaces the XP tab).
- Settings is now the last tab, with a link to **Configure Automated Tips & Reminders**.
- “Set up your game” is now **Recommended Game Settings**.

### Fixes
- The glow around the collapsed icon is no longer cut off.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.13.1

### New license
- From this version on, PoE2 Trailguide is free to use and to change for your own personal use, but not to redistribute. See LICENSE in the app folder.
- The code that comes from P4wny PoE2 Companion stays under the MIT License.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.13.0

### A new name
- The app is now **PoE2 Trailguide**. Your settings and progress come with you.

### Updates
- The app now updates itself: press **Update now** and it restarts on the new version, with your progress and settings as they were.
- Updates are a few MB instead of the whole app.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof).

## 0.12.0

### Help for new players
- **A new Tips tab** with the basics: what to craft first, how damage bonuses work, searching the skill tree and more.
- **Finding your way around:** the landmarks that lead to exits and bosses, area by area. The area you're in comes first.
- **Set up your game:** a short checklist of game settings worth changing, showing where to find each one.
- **Tips right where you need them,** under some steps, such as where to find a better weapon.
- **A reminder every 5 levels** to check vendors for better items.
- Every tip and reminder can be switched off.

### Following the campaign
- Your next step is shown in large type. Click it to tick it off.
- Optional steps say whether they're **Worth it** or **Safe to skip**, and why.
- Screenshots show what to look for and what to click, especially in Act III.
- A clearer map that shows how much you've done in each area and stays readable in any window size.
- New tabs for Act V and Act VI, which fill in as you play.

### Automatic progress tracking
- The app reads the game log and ticks steps for you, such as areas you enter, bosses you kill and rewards you receive.
- When it isn't sure, the step pulses green so you can confirm it (English game only). Steps it can't detect say **tick it yourself**.
- Each character keeps its own progress.

### Permanent buffs
- **★ Buffs** lists every permanent buff in the campaign: what you have and what's still out there.
- A warning if you leave an area without collecting one.
- Optionally, a list of everything you skipped each time you leave an area.

### Compact mode
- Shrink the overlay to just your next step with **⊟** or **Ctrl+Shift+↓**.
- Scroll the mouse wheel to look ahead or back, and hover a step for its pictures and tips.

### Bosses and trials
- **Trial of the Sekhemas helper:** explains Honour, traps and room types, and keeps count of your keys.
- **Jamanra fight:** shows which stage you're in and what to do.
- Resistance targets for the act bosses.

### Fixes
- Many route corrections, including where the Large Soul Core goes in Act III.
- If the overlay crashes, it reloads instead of leaving an invisible window.
- The **—** button now minimizes to the taskbar.

### Credits
Built on [P4wny PoE2 Companion](https://github.com/P4wnyhof/p4wny-poe2-companion), created by [P4wnyhof](https://youtube.com/@P4wnyhof). Thank you for making it.

## 0.11.3
- The timer tab is labelled "Timer" instead of the ⏱ symbol.

## 0.11.2
- **Weapon DPS search**: martial weapons (bows, crossbows, quarterstaves, maces, spears, swords, axes, daggers, claws, flails, talismans) are priced by total DPS like the trade site, with pDPS/eDPS as options. Local damage and attack-speed mods start unticked since DPS covers them. Wands, staves and sceptres are searched by their mods. Listings show each weapon's DPS.
- **"Open on trade site" opens in your normal browser** — the trade site's Cloudflare human check loops inside embedded browsers. You're usually already logged in there, so whispering works right away.
- The poe.ninja window falls back to your browser automatically if Cloudflare asks for a human check.
- **Ctrl+D on a skill or support gem opens poe.ninja's linked gems straight away**, without the popup.
- Root cause of the Ctrl+D / Ctrl+C problem: Electron 45 returns clipboard text asynchronously; the companion now waits for it (with a Windows PowerShell fallback). "Check copied item" tells you what it found if it isn't an item.
- **Speedrun timer only starts when you press Start** (button, mini-timer ▶ or hotkey), no longer by itself on login. It starts in the act you're in, then splits each act automatically. Collapsing gives the Divine Orb unless a run is going.
- **Fix: Ctrl+D crashed with "A JavaScript error occurred in the main process"** when the clipboard couldn't be read. The clipboard is now read two ways (Electron and Windows PowerShell), so both Ctrl+D and "check copied item" work even when one way fails.
- A stray error can no longer pop up a crash window over the game; it's written to `errors.log` instead. Price-check steps are logged to `pricecheck.log` (both in `%APPDATA%\P4wny PoE2 Companion`).
- **Update notice**: the companion checks GitHub for a new release at start and every 6 hours. A gold ⬆ button appears at the top with what's new and a Download button. "Check for updates" is also under ⚙.
- Tested: 180 price checks plus 36 open/close cycles of every window with no errors and flat memory.

## 0.11.1
- Skill gems: the price check no longer searches the trade site automatically (skill gems are rarely traded); the popular-supports button comes first. Search is still one click away.
- Gem listings show gem level and quality.

## 0.11.0
- **Popular supports for skill gems**: Ctrl+D on a skill gem shows "Show popular supports on poe.ninja". It opens poe.ninja's builds for that skill in an in-app window and jumps straight to the support gems players link with it most. On a support gem it shows the builds that use it.

## 0.10.1
- Fix: item names and icons in the Prices tab, economy tracker and price check were missing (poe.ninja moved them in its data).
- Bigger ▶/⏸/⏹ symbols on the mini timer.

## 0.10.0
- **Price check**: hover an item in the game and press Ctrl+D. The companion copies the item, searches the official PoE2 trade site and shows a popup with what it's worth, the cheapest listings, and the item's mods as filters you can untick or change.
- Smart defaults: resistances are combined into total elemental resistance, filler mods start unticked, minimums start at 85% of your rolls.
- Currency, runes, essences, gems and uniques also show the poe.ninja price (with the total for your stack).
- "Open on trade site" opens the same search in an in-app window. Log in there once to get account-based limits and whisper sellers.
- Respects the trade site's rate limits and shows a countdown when you hit them.
- "Check copied item" button in the Prices tab for items you copied with Ctrl+C yourself.

## 0.9.2
- Collapsing the overlay always shrinks to the speedrun timer while a run is going or paused, from any tab.

## 0.9.1
- Mini timer has ▶/⏸ (start, pause, resume) and ⏹ (stop) buttons.
- Timer shows hundredths of a second (main clock, mini timer, splits).
- Act splits use the moment the act change is detected instead of whole-second log timestamps.
- Start/pause hotkey also starts a new run. New optional "Timer: stop" hotkey.
- Hotkeys save as soon as you press them and show ✓ active / ✗ taken by another program. F-keys work alone.

## 0.9.0
- Speedrun timer tab with automatic Act 1–6 splits from Client.txt, personal best and best segments.
- Collapsing from the timer tab shrinks to a mini timer instead of the Divine Orb.
- Hotkeys for timer pause/resume, split and reset, plus a hotkey editor in ⚙.

## Before 0.9.0
These features were built before versions were tracked in Git:
- Regex builder for vendors and relics, with act presets that replace each other and highlight their buttons.
- poe.ninja price lookup (list, heatmap, flips, compare) and a poe.ninja-style economy tracker window with item icons.
- Campaign route overlay per act, focused on permanent buffs and fixed rewards, with event pictures from poe2wiki and recommended levels from GuyThatDies' guide.
- XP tab using the PoE2 XP-penalty formula (3 + 1 per 16 levels safe range), reading level and area level from Client.txt.
- Automatic Client.txt detection, picking the newest log.
- P4wny hub with YouTube videos, builds in an in-app Mobalytics window and a support link.
- Collapse to a draggable, pinnable Divine Orb. Click-through mode with clickable header buttons.
