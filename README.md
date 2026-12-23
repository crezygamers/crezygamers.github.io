# CrezyGamers

Free browser games ka store. Sirf HTML, CSS aur JavaScript. Koi backend nahi, GitHub Pages par hosted.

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

## Game upload flow (bina backend ke)

1. Developer upload.html par 4 steps me game bharta hai.
2. Browser ZIP banata hai jisme `games/<slug>/...` folder hota hai.
3. ZIP GitHub Issue me attach hoti hai (label: submission).
4. Maintainer ZIP ko repo me extract karta hai, `data/games.json` me entry add karta hai, `"status": "approved"` karta hai, aur commit + push karta hai.

## Game banane ke rules

- `index.html` zaroori hai. Relative paths use karein (`style.css`, `images/a.png`).
- Sab files ZIP ke andar hon. Bahar ke CDN ya server par depend na karein.
- Game me `localStorage` ya cookies use karein to try/catch lagayein, kyunki game sandbox me chalta hai.
- Total size 15 MB ke andar.

## Local test

```bash
python3 -m http.server 8000
```

Phir browser me http://localhost:8000 kholein. (`file://` se games.json load nahi hota.)

## Maintainer: naya game approve karna

```bash
unzip -o ~/storage/downloads/<slug>.zip -d .
nano data/games.json        # entry add karein, status "approved" karein
git add -A && git commit -m "Add game: <slug>" && git push origin HEAD:main
```
