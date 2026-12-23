# CrezyGamers

Free browser games ka store. Frontend static HTML, CSS aur JavaScript hai; app database/server nahi chahiye. GitHub Actions optional upload PR banata hai.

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
```

## Game upload flow (database ke bina)

1. Developer upload.html par 4 steps me game bharta hai.
2. Browser ZIP banata hai jisme `games/<slug>/...` folder hota hai.
3. ZIP GitHub Issue me attach hoti hai (label: enhancement).
4. Maintainer Actions tab me **Prepare game submission PR** chala kar issue number deta hai. Workflow ZIP validate karke pending game ke saath draft PR banata hai.
5. Maintainer PR me game review karta hai, zarurat par `"status": "approved"` karta hai, phir merge karta hai. Manual ZIP extraction abhi bhi fallback hai.

GitHub Actions ko PR banane dene ke liye repository Settings → Actions → General me **Allow GitHub Actions to create and approve pull requests** enable karein. Workflow `GITHUB_TOKEN` use karta hai; koi token website/browser me nahi rakha jata.

Saved games, recently played list, local play counts, aur upload draft browser ke `localStorage` me rehte hain. Ye data usi device/browser tak seemit hai, GitHub par sync nahi hota.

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

## Maintainer: manual game approval fallback

```bash
unzip -l ~/storage/downloads/<slug>.zip
```

Unreviewed ZIP ko seedha repo me extract na karein. Pehle paths/files inspect karein, temporary folder me verify karein, phir `games/<slug>/` aur metadata ko manually copy karke status review ke baad hi `approved` karein.
