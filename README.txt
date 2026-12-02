CONSTRUCTION CREW RACERS – ONLINE (each player on their own phone)
==================================================================

FILES
  Code.gs          Server code (rooms, players, race timing)
  Index.html       The game screen every phone loads
  appsscript.json  Optional project settings (only needed if you use "clasp")

SET UP ON GOOGLE APPS SCRIPT (about 5 minutes, one time)
 1. Go to https://script.google.com and click "New project".
 2. Rename the project (top-left) to "Construction Crew Racers".
 3. Code.gs: delete everything in the default Code.gs and paste in Code.gs from this folder.
 4. Click "+" next to Files > HTML, name it exactly:  Index   (it becomes Index.html).
    Delete what's inside and paste in Index.html from this folder.
 5. Click the Save icon.
 6. Click "Deploy" > "New deployment" > the gear icon > "Web app".
      Description:      Racers v1
      Execute as:       Me
      Who has access:   Anyone            (players don't need to sign in)
                        - or "Anyone within <your organisation>" if every player
                          has a school Google account
 7. Click "Deploy". Google asks you to authorise the first time:
      Authorise access > choose your account > "Advanced" > "Go to ... (unsafe)" > Allow.
    (This is normal for your own scripts. The game only uses Google's temporary cache.)
 8. Copy the "Web app" URL (ends in /exec). This is the game link.

UPDATING LATER
  After editing the code: Deploy > Manage deployments > pencil icon >
  Version: "New version" > Deploy.  The /exec link stays the same.

HOW TO PLAY
 1. Everyone opens the game link on their phone.
 2. One person types a name and taps "Create a room" - they are the host (crown).
 3. Friends join by scanning the QR code, tapping the shared link, or typing the
    4-letter room code. Up to 5 players per room.
 4. Everyone picks a different vehicle: Excavator, Bulldozer, Dump Truck,
    Cement Mixer or Road Roller.
 5. The host taps START RACE. After a 5-second countdown, all phones start together.
 6. Tap the big LEFT / RIGHT buttons to switch lanes. Everyone races the same track.
    Hit an obstacle = frozen for 1 second. Rivals appear as faded "ghost" vehicles,
    and live positions are shown at the top-left.
 7. When everyone finishes (or after 90 seconds) every phone shows the leaderboard
    with the Top 3 podium. The host can tap "Race Again" (new random track) or
    "Change Vehicles".

GOOD TO KNOW
 - Your own vehicle responds instantly; rivals' ghosts update about every half
   second, so they may move slightly jerkily on slow networks.
 - Several groups can play at once - each group just creates its own room.
 - If a phone reloads the page, it rejoins the same room automatically.
 - Players who close the game are dropped from the next race after ~30 seconds.
 - Rooms are deleted automatically after 6 hours.
 - To test alone on a computer, open the link in 2-3 browser tabs.
