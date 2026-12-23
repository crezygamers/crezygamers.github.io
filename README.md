# CrezyGamers

Free browser games ka store. Frontend static HTML, CSS aur JavaScript hai; app database/server nahi chahiye. GitHub Actions validated game uploads ko publish karta hai.

Live: https://crezygamers.github.io

## Structure

```
index.html        Home (store)
game.html         Game page + player (?id=...)
upload.html       4-step upload wizard (ZIP banata hai)
js/               icons, ui, zip, store, app, player, upload
css/style.css
data/games.json   Games ki list (status: approved / pending)
games/<slug>/     Har game ka folder (index.html + poster.jpg)
assets/logo.svg
assets/fontawesome.svg  Self-hosted Font Awesome Free solid icons
```

## Game upload flow (database ke bina)

1. Developer upload.html par 4 steps me game bharta hai.
2. Browser ZIP banata hai jisme `games/<slug>/...` folder hota hai.
3. ZIP GitHub Issue me attach hoti hai (label: enhancement).
4. Issue create hote hi GitHub Actions ZIP aur metadata validate karta hai, game ko `"status": "approved"` ke saath `main` par publish karta hai, aur `@crezygamers` ko us issue par notify karta hai.

Approval automatic hai: file paths, file types, ZIP size aur metadata structural checks pass hone chahiye. Ye manual malware/code review nahi hai; admin notification publish ke baad bheji jati hai. GitHub Actions ko default branch par push ki permission chahiye. Workflow `GITHUB_TOKEN` use karta hai; koi token website/browser me nahi rakha jata.

Saved games, recently played list, local play counts, aur upload draft browser ke `localStorage` me rehte hain. Ye data usi device/browser tak seemit hai, GitHub par sync nahi hota.

Store icons Font Awesome Free 6.7.2 se hain, locally served; icon artwork CC BY 4.0, Font Awesome code MIT license ke tahat hai.

## Game banane ke rules

- `index.html` zaroori hai. Relative paths use karein (`style.css`, `images/a.png`).
- Upload wizard me poora game folder chunein; uske andar ke subfolders aur relative paths ZIP me preserve hote hain.
- Sab files ZIP ke andar hon. Bahar ke CDN ya server par depend na karein.
- Game me `localStorage` ya cookies use karein to try/catch lagayein, kyunki game sandbox me chalta hai.
- Total size 15 MB ke andar.

## Local test

```bash
python3 -m http.server 8000
```

Phir browser me http://localhost:8000 kholein. (`file://` se games.json load nahi hota.)

## Maintainer: manual recovery fallback

```bash
unzip -l ~/storage/downloads/<slug>.zip
```

Agar automated publish fail ho, to unreviewed ZIP ko seedha repo me extract na karein. Pehle paths/files inspect karein aur temporary folder me verify karein; phir `games/<slug>/` aur catalog entry manually recover karein.
