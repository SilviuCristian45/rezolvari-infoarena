# rezolvări infoarena

Platformă educațională în română, cu explicații, simulatoare, soluții C++ și Python 3 și discuții pentru 13 probleme. Etichetele din tabel indică încadrarea pentru clasele IX–XI și pregătirea OJI/ONI. Frontend-ul este servit direct din `public/`. Proiectul folosește Node.js 18+, Fastify și PostgreSQL, fără etapă de build.

## Rulare locală în WSL

În terminalul distribuției WSL, instalează Node.js 18 sau mai nou și npm. Rulează comenzile următoare din directorul proiectului.

```sh
npm install
cp server/.env.example server/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Copiază valoarea generată în `JWT_SECRET`, în `server/.env`.

### PostgreSQL local

```sh
sudo apt install postgresql
sudo service postgresql start
sudo -u postgres createuser --pwprompt rezolvari
sudo -u postgres createdb --owner=rezolvari rezolvari
```

Actualizează `DATABASE_URL` cu parola introdusă pentru rolul PostgreSQL. Dacă parola conține caractere rezervate, codifică-le pentru URL. Păstrează `DB_SSL=false`.

### PostgreSQL pe Neon

Copiază în `DATABASE_URL` șirul de conectare din consola Neon și setează `DB_SSL=true`. Aplicația folosește validarea standard a certificatului TLS.

### Inițializare și pornire

```sh
npm run db:init
npm start
```

Deschide [aplicația locală](http://127.0.0.1:3001). Inițializarea aplică `schema.sql` și `seed.sql` într-o tranzacție. O rulare repetată păstrează conturile, articolele și comentariile existente.

Cu `ENABLE_DEMO_ACCOUNTS=true`, serverul setează la pornire parola `infoarena123` pentru `prof_popescu` și `andrei_ix`. Profesorul demonstrativ poate fixa comentarii. Orice membru autentificat poate răspunde și acorda un vot per comentariu.

### Administratorul inițial

La pornire, serverul aplică migrarea schemei și creează administratorul dacă baza nu conține deja unul. Poți configura `ADMIN_USERNAME` (implicit `admin`), `ADMIN_EMAIL` (implicit `admin@rezolvari-infoarena.ro`) și `ADMIN_PASSWORD` (8–128 de caractere). În dezvoltare, parola implicită este `infoarena123`. În producție, dacă parola lipsește, serverul generează una aleator și o afișează o singură dată în jurnal după crearea contului. Schimbarea variabilelor după inițializare nu modifică administratorul existent. Pentru producție, folosește o parolă proprie și păstrează accesul la jurnal restricționat.

La upgrade, pornește serverul pentru migrarea schemei sau rulează `npm run db:init` pentru a aplica atât migrarea, cât și articolele BFS și SCMax. Cookie-urile emise de versiunea anterioară expiră la prima cerere autentificată. Unicul administrator demo dintr-o versiune veche, dacă are deja o parolă inițializată, este păstrat. Înainte de a dezactiva conturile demo pe o astfel de bază, creează un administrator de producție din panou.

## Editor și parcurgerea simulatoarelor

După autentificare, meniul **editor articole** deschide `/admin` pentru administratori și `/editor` pentru profesorii verificați. Ambele pagini permit crearea și editarea problemelor, previzualizarea articolului și inserarea diagramelor PNG, JPEG, WebP sau SVG de cel mult 2 MB. HTML-ul editorial și diagramele SVG sunt filtrate pe server. Fișierele încărcate se păstrează în `public/images/uploads/`. Include directorul în copia de siguranță a aplicației.

Administratorii pot aproba sau revoca verificarea profesorilor și pot șterge probleme și comentarii. Tabul **Utilizatori** permite crearea conturilor, schimbarea rolului, blocarea, resetarea parolei și revocarea sesiunilor. O parolă generată la resetare este returnată o singură dată. Tabul **Setări Sesiuni** gestionează durata sesiunilor noi, implicit 24 de ore sau 14 zile cu **Păstrează-mă autentificat**, și permite deconectarea globală. Blocarea unui cont, resetarea parolei și revocarea invalidează imediat sesiunile emise anterior. Ține conturile demo dezactivate pe VPS.

Pagina cere codul C++ și Python 3 după ultimul pas al simulatorului și reține deblocarea per problemă în browser. Butonul de copiere folosește limbajul selectat. Profesorii verificați și administratorii au o scurtătură pentru sesiunea curentă a paginii. Articolele fără simulator afișează codul imediat. Aceasta este o regulă de parcurgere în interfață. Endpointul public `/api/problems/:slug/code` returnează ambele surse. Lista și detaliile includ `curriculum_tag` și returnează textul câmpului `python_code` când cererea include `?include_code=true`.

Simulatorul BFS acceptă grafuri orientate sau neorientate și un nod de start editabil. Configurația din editor acceptă noduri `{"id":1,"x":45,"y":80}`, arce `[1,2]`, `start` și `directed`. Simulatorul SCMax acceptă `{"values":[24,12,15,15,19]}` și arată pașii recurenței O(N²). Codul C++ dat pentru SCMax reconstruiește un subșir în O(N log N).

Interclasarea acceptă un vector de cel mult 16 numere naturale. Simulatorul permutărilor acceptă `n` între 2 și 4. DFS colorează componentele conexe și arată stiva apelurilor. Dijkstra acceptă arce `[sursă, destinație, cost]` cu ponderi nenegative și arată heap-ul, distanțele și relaxarea. Codul pentru fiecare limbaj folosește fișierele oficiale de intrare și ieșire. Limitele afișate sunt cele din enunțurile infoarena, iar exemplele Python sunt pentru studiu și rulare locală.

La upgrade, startup-ul adaugă coloanele și completează sursele Python și etichetele lipsă ale celor cinci probleme existente. Valorile deja completate sunt păstrate. Rulează `npm run db:init` pentru inserarea celor patru probleme noi. Scriptul de deploy include migrarea și aplică seed-ul înainte de repornire.

Lotul 2 adaugă minimele pe ferestre cu deque, rucsacul 0/1, APM prin Kruskal și interogări cu actualizări pe arborele de intervale. Filtrul Programă acceptă `?curriculum=ix`, `x`, `xi` sau `oji-oni`. Filtrul OJI / ONI include orice problemă cu una dintre cele două etichete. Progresul din bara laterală se calculează în browser pe baza simulatoarelor finalizate și a arhivei curente. Scurtătura profesorului deblochează codul pentru pagina curentă fără să înregistreze progres.

`/sitemap.xml` listează pagina principală și problemele publicate, cu datele de actualizare. `/robots.txt` indică sitemap-ul și exclude rutele de administrare și API. Configurează opțional `SITE_URL=https://rezolvari-infoarena.duckdns.org` în `server/.env`. Când variabila lipsește, ambele rute folosesc originea cererii.

### Mod Predare și fișă de lucru

Lângă titlul problemei, **Mod Predare (Whiteboard)** mărește textul și simulatorul și ascunde navigarea și comentariile. Bara flotantă oferă fullscreen și, de la 1100 px lățime, vizualizare alăturată a simulatorului și codului. În afara câmpurilor de formular, **← / →** schimbă pasul, **Space** pornește sau oprește redarea, iar **Ctrl+Z** anulează ultima trasare. **Esc** revine la Pointer dacă este activ un instrument de desenare sau închide modul.

Creionul, evidențiatorul și radiera funcționează cu mouse, touch și stylus. Modul Pointer permite folosirea simulatorului și a tab-urilor de cod fără să șteargă adnotările. Adnotările rămân în pagina curentă și sunt eliminate la ieșirea din mod, la schimbarea problemei sau prin **Curăță tabla**. Funcțiile rulează în browser, fără rute API sau date noi pe server.

**Fișă de lucru (Print)** deschide dialogul de printare A4. Fișa păstrează metadatele, explicația, pasul curent al simulatorului și sursa din limbajul selectat dacă este deblocată. Navigarea, comentariile, comenzile și adnotările sunt ascunse la printare.

### Laborator Python Live

După deblocarea codului, deschide tabul **Python 3 (programă)** și apasă **Testează / Editează în browser**. Laboratorul încarcă soluția și un exemplu de intrare pentru fiecare dintre cele 13 probleme. Poți edita ambele câmpuri. În editor, **Tab** inserează patru spații, iar **Shift+Tab** mută focusul la controlul anterior. **Resetează codul** restaurează sursa articolului și păstrează intrarea editată.

Pyodide 0.26.4 este descărcat de pe jsDelivr la prima apăsare pe **Rulează Python**. Interpretorul este reutilizat până la oprirea workerului sau ieșirea din pagină. Execuția are o limită de cinci secunde, măsurată separat de încărcarea inițială. **Oprește** închide workerul, iar următoarea rulare pornește unul nou.

Fiecare rulare creează un director virtual, scrie fișierul `<slug>.in` și citește fișierul `<slug>.out` dacă a fost generat. Consola și erorile apar separat. Ieșirile afișate sunt limitate la 64 KiB fiecare. Codul și datele de intrare rămân în browser. Workerul rulează într-un cadru izolat, cu acces de rețea la CDN pentru încărcarea interpretorului. Laboratorul funcționează în Mod Predare și este ascuns pe fișa imprimată.

### C++ de școală și lecții IX–XII

Cele 13 probleme oferă taburile **C++ (Școală / Bac)**, **C++ (STL / Olimpiadă)** și **Python 3 (Programă)**. Varianta școlară folosește tablouri statice și operații implementate explicit. Pentru Dijkstra și APM, aceasta are timp O(N² + M) și este destinată studiului pe exemple. Tabul STL păstrează soluțiile existente. Toate variantele se deblochează împreună. API-ul de detalii include `cpp_school_code` când cererea specifică `?include_code=true`. Endpointul de cod returnează cele trei surse. Migrarea completează câmpul școlar numai când este gol.

**Lecții (IX–XII)** grupează 26 de lecții pe clase și unități. Lecțiile afișează codul imediat. Butonul Python lansează laboratorul cu intrare pentru `input()` și arată mesajele `print()` în consolă. Mod Predare și fișa A4 funcționează și pe lecții. Editorul pentru administratori și profesori verificați are tabul **Lecții**, cu previzualizare, încărcare de diagrame și câmpuri pentru schema și interogarea SQL.

Parcursul urmează temele cerute pentru specializarea matematică-informatică. Ministerul precizează că programele noi se aplică progresiv, începând cu clasa a IX-a în anul școlar 2026–2027. [Informarea Ministerului Educației](https://www.edu.ro/press_rel_02_2026)

### Laborator SQL Live

Lecțiile de baze de date din clasa a XII-a afișează tabul **SQL (Baze de date)**. **Rulează SQL în browser** deschide editorul și o secțiune colapsabilă pentru schema și datele de probă. Fiecare execuție recreează baza SQLite temporară, aplică schema și execută scriptul. Tabelul afișează rezultatul ultimei interogări, numărul de rânduri returnate și totalul celor afectate de comenzile de modificare. Previzualizarea afișează cel mult 200 de rânduri și 40 de coloane.

SQL și Python folosesc același worker Pyodide din lecție, cu `sqlite3` încărcat la inițializare și limita de cinci secunde pentru execuție. Datele de lucru rămân în browser. **Resetează** restaurează schema și interogarea din lecție. Modul Predare permite folosirea laboratorului, iar fișa A4 include codul SQL selectat fără controalele interactive.

Cele șapte lecții pentru clasa a XII-a acoperă modelarea relațională, normalizarea, SQL, accesul din Python, preprocesarea datelor, algoritmii de învățare automată și bibliotecile Python pentru analiză. Programa nouă de informatică pentru clasa a XII-a se aplică începând cu anul școlar 2029–2030. [Ordinul 4.370/2026 și anexa de informatică](https://www.monitoruljuridic.ro/monitorul-oficial/591-bis/2026-07-20/)

## Pornire pe Windows

Pentru sesiunea locală am folosit PGlite cu date persistente în `.local/postgres`. Motorul PostgreSQL local ascultă pe `127.0.0.1:15437`, iar Fastify pe `127.0.0.1:3001`. Pachetele de dezvoltare sunt instalate separat în `.local/tools`.

Din PowerShell, în directorul proiectului, cu Node.js 24:

```powershell
npm.cmd ci
npm.cmd install --prefix .local/tools @electric-sql/pglite@0.6.3 @electric-sql/pglite-socket@0.3.3
powershell.exe -NoProfile -File deploy/start-local.ps1
```

Scriptul creează `server/.env` cu un secret JWT aleator dacă fișierul lipsește, pornește baza, aplică schema și datele inițiale, pornește aplicația cu conturile demo active și verifică API-ul. Pentru o configurație existentă, folosește valoarea `JWT_SECRET` deja configurată. Deschide [aplicația locală](http://127.0.0.1:3001/) după mesajul de pornire.

Jurnalele sunt în `.local/app.log`, `.local/app-error.log`, `.local/db.log` și `.local/db-error.log`. Pentru oprire, identifică procesele Node care ascultă pe porturile 3001 și 15437. PID-urile înregistrate la pornire se găsesc în `.local/app.pid` și `.local/db.pid`. Oprește întâi aplicația, apoi baza. Rulează din nou scriptul pentru repornire.

```powershell
Invoke-RestMethod http://127.0.0.1:3001/api/problems
```

La inițializare, API-ul a returnat trei rezolvări, un profesor verificat și doi membri. Am deschis pagina locală în browser și am verificat că se încarcă articolul CMMDC, simulatorul, comentariile și statisticile.

Interfața a fost adaptată după referințele furnizate, cu antet compact, bară laterală de 205 px, tabel cu două perechi de câmpuri pe rând și panouri pentru simulator și cod. După actualizarea șablonului am repornit Fastify, am reîncărcat pagina locală și am verificat tabelul și navigarea între pașii simulatorului CMMDC.

## Deploy pe VPS cu Caddy și systemd

### Scripturi reutilizabile

Din Bash, în directorul proiectului:

```bash
chmod +x deploy/scripts/*.sh
./deploy/scripts/connect.sh
./deploy/scripts/connect.sh oracle
./deploy/scripts/deploy.sh --alias oracle --local-only
./deploy/scripts/deploy.sh --alias oracle --domain rezolvari-infoarena.duckdns.org --publish-only
```

`connect.sh` acceptă un alias sau cere interactiv IP-ul, utilizatorul, fișierul cheii SSH și portul. Poți salva preferințele în `.deploy.env`, un fișier local ignorat de Git. Scriptul de deploy acceptă și `--directory` și `--port`. Cu o instalare existentă, portul provine din `server/.env`. Pentru o instalare nouă, scriptul caută primul port liber începând de la valoarea cerută.

`deploy.sh` verifică serverul, copiază proiectul într-un director temporar și sincronizează aplicația prin `rsync` pe VPS. Pe clienții fără `rsync`, transferul până la staging folosește un flux tar peste SSH. Sincronizarea exclude mediile locale, secretele, dependențele și imaginile încărcate. Scriptul folosește `sudo -n` pe VPS și are nevoie de acces la PostgreSQL local prin contul de sistem `postgres`. Rolul de bază de date și baza sunt dedicate aplicației. Dacă găsește obiecte existente fără configurația dedicată, se oprește.

`--local-only` instalează și verifică serviciul pe loopback. `--publish-only` publică un serviciu deja funcțional, după ce domeniul indicat rezolvă către VPS. Fără aceste opțiuni, scriptul instalează și publică în aceeași rulare. Înainte de publicare, compară rutele Caddy din fișier cu cele active, salvează un backup, validează configurația completă în mediul serviciului Caddy și verifică HTTPS după reload. Dacă publicarea eșuează, restaurează configurația anterioară.

Instalarea din 11 decembrie 2026 folosește aliasul `oracle`, directorul `/var/www/rezolvari-infoarena`, portul `127.0.0.1:3001` și baza locală `rezolvari_infoarena`. Site-ul este [rezolvari-infoarena.duckdns.org](https://rezolvari-infoarena.duckdns.org/). Configurația dedicată este în `/etc/caddy/rezolvari-infoarena.caddy`, iar copia de siguranță a configurației principale este `/etc/caddy/Caddyfile.bak.20261211_094326`.

Fișierele statice trebuie să fie lizibile de contul serviciului Caddy. Deploy-ul aplică permisiunile `755` pentru directoare și `644` pentru fișierele copiate, păstrează `server/.env` la `600` și verifică prin HTTPS foaia de stil și modulele JavaScript înainte să considere publicarea reușită.

### Backup PostgreSQL zilnic

Scriptul face un dump comprimat al bazei dedicate `rezolvari_infoarena` în `/var/backups/rezolvari-infoarena/`. Scrie întâi într-un fișier temporar, verifică arhiva și șterge dump-urile mai vechi conform regulii `-mtime +14`. Directorul și dump-urile sunt accesibile doar utilizatorului root.

Pe VPS, rulează primul backup și instalează programarea pentru ora 03:00 în fusul orar al serverului:

```bash
ssh oracle
sudo install -o root -g root -m 755 /var/www/rezolvari-infoarena/deploy/scripts/backup-db.sh /usr/local/sbin/rezolvari-infoarena-backup
sudo /usr/local/sbin/rezolvari-infoarena-backup
printf '%s\n' '0 3 * * * root /usr/local/sbin/rezolvari-infoarena-backup' \
  | sudo tee /etc/cron.d/rezolvari-infoarena-backup >/dev/null
sudo chmod 644 /etc/cron.d/rezolvari-infoarena-backup
```

### Configurare manuală

1. Instalează Node.js, npm, Caddy și PostgreSQL sau configurează o bază Neon. Setează în DNS domeniul către VPS și permite traficul HTTP și HTTPS.
2. Copiază proiectul în `/var/www/rezolvari-infoarena`. Din acest director rulează `npm ci --omit=dev` dacă există `package-lock.json`, sau `npm install --omit=dev`. Unitatea folosește `/usr/bin/node`.
3. Configurează `server/.env` cu parola bazei, un secret JWT nou, `NODE_ENV=production`, `HOST=127.0.0.1`, `PORT=3001`, `TRUST_PROXY=true` și `ENABLE_DEMO_ACCOUNTS=false`. Acordă contului `www-data` acces de citire la configurație și limitează accesul celorlalți utilizatori. Fișierele din `public/` trebuie să fie accesibile și contului Caddy.
4. Rulează `npm run db:init` dintr-un cont cu acces la configurație. Instalează și pornește serviciul.

```sh
sudo install -d -o www-data -g www-data -m 755 /var/www/rezolvari-infoarena/public/images/uploads
sudo install -m 644 deploy/rezolvari-infoarena.service /etc/systemd/system/
sudo systemd-analyze verify /etc/systemd/system/rezolvari-infoarena.service
sudo systemctl daemon-reload
sudo systemctl enable --now rezolvari-infoarena
sudo journalctl -u rezolvari-infoarena -n 50
```

5. Înlocuiește `{$SITE_DOMAIN}` din `deploy/Caddyfile` cu domeniul real. Dacă folosești și `www`, configurează ambele nume în DNS și listează-le separate prin virgulă. Poți transmite aceeași listă prin variabila `SITE_DOMAIN`, disponibilă atât serviciului Caddy, cât și comenzii de validare. Adaugă blocul în `/etc/caddy/Caddyfile`, apoi validează și reîncarcă.

```sh
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

Caddy servește resursele statice cu revalidare la fiecare reutilizare, deoarece CSS și JavaScript au nume stabile. Paginile și cererile API merg către Fastify. Unitatea limitează memoria procesului la 256 MiB și setează `NODE_ENV=production` la lansarea Node. Dacă serviciul PostgreSQL local pornește în aceeași tranzacție systemd, aplicația pornește după el. Cu Neon, aplicația depinde de conectivitatea la rețea.

## Verificări

```sh
npm run check
npm run db:init
```

Prima comandă verifică sintaxa modulelor JavaScript. A doua execută schema și datele inițiale pe baza de date configurată. Pentru o verificare manuală, deschide cele trei probleme, modifică intrările simulatoarelor, testează autentificarea, răspunsurile, voturile și fixarea unui comentariu. Simulatorul pentru ciur limitează intrarea la 100 pentru lizibilitatea grilei. Soluția C++ acceptă întreaga limită din enunț.

Extensia a fost testată cu cereri HTTP pe instanța locală PGlite și prin DOM. Verificările au acoperit accesul profesorului, administratorului și elevului, crearea și editarea articolului, refuzul unui slug duplicat, previzualizarea filtrată, uploadul SVG, limita de 2 MB, revocarea și reaprobarea unui profesor și moderarea comentariilor. Pentru toate cele trei probleme s-au verificat starea inițială, deblocarea la ultimul pas și persistența după reîncărcare. S-au verificat și redarea automată, accesul profesorului și un articol fără simulator.

Extensia pentru sesiuni a fost verificată pe PGlite atât cu o schemă anterioară, cât și plecând de la o bază goală cu serverul pe Node.js 18. Testele au acoperit inițializarea idempotentă a administratorului, crearea conturilor din panou, resetarea parolei, răspunsul 401 imediat după revocare, blocarea și ambele durate de sesiune. Pentru BFS și SCMax au fost verificate rezultatele, blocarea inițială și persistența deblocării după reîncărcare.

Extensia C++ și Python 3 a fost testată pe o schemă PGlite anterioară și cu două rulări consecutive ale seed-ului. Testele au acoperit editorul, API-ul, cele patru simulatoare noi și comutarea limbajului, copierea și persistența deblocării pe toate cele nouă pagini. Soluțiile C++17 au fost compilate cu GCC, iar perechile C++ și Python 3 au fost executate în WSL pe exemple reprezentative.

Lotul 2 a fost testat pe PGlite cu o migrare și două rulări consecutive ale seed-ului. Testele au verificat simulatorul fiecărei probleme noi, propagarea actualizării în Arbint, filtrele, progresul și documentele SEO. Soluțiile C++17 și Python 3 au fost executate în WSL pe exemple reprezentative.

Modul Predare a fost verificat în Chrome pe o instanță PGlite, pe CMMDC, Căutare binară, Algsort, BFS, Dijkstra și Arbint. Testele au inclus desenarea cu mouse, touch și stylus, păstrarea adnotărilor la schimbarea pasului și dimensiunii ferestrei, radiera, Undo, Clear, split responsive, fullscreen, shortcut-uri, imprimarea PDF și deblocarea codului.

Laboratorul Python a fost verificat în Chrome pe PGlite, cu interpretorul real de pe CDN. Testele au comparat fișierele de ieșire pentru CMMDC, BFS, Dijkstra și Arbint și au acoperit resetarea editorului, mesajele de consolă, erorile de sintaxă, izolarea rulărilor, limita de cinci secunde și oprirea manuală. Au fost verificate și recuperarea după oprire, Learning Gate, Mod Predare în split și ascunderea laboratorului la imprimare.

Extensia pentru lecții a fost testată în Chrome cu PGlite și o schemă anterioară. Verificarea a acoperit migrarea datelor, 19 lecții, trei taburi și copierea codului, rularea Python cu intrare standard, Mod Predare, print A4 și editorul. În WSL au fost compilate și rulate cele 13 variante de școală și exemplele din lecții. Ieșirile C++ și Python au coincis pe datele de probă ale fiecărei lecții.

Clasa a XII-a și laboratorul SQL au fost verificate pe o bază PGlite cu cele 13 probleme și 19 lecții anterioare. Testele au verificat migrarea la 26 de lecții, 41 de URL-uri în sitemap, filtrul de clasă, execuția SQLite reală din Chrome, resetarea, tratarea erorilor, oprirea după cinci secunde și exemplele Python pentru baze de date și ML.

Enunțurile și limitele provin din [CMMDC](https://www.infoarena.ro/problema/cmmdc), [Căutare binară](https://www.infoarena.ro/problema/cautbin), [Ciur](https://www.infoarena.ro/problema/ciur), [BFS](https://www.infoarena.ro/problema/bfs), [SCMax](https://www.infoarena.ro/problema/scmax), [Algsort](https://www.infoarena.ro/problema/algsort), [Permutări](https://www.infoarena.ro/problema/permutari), [DFS](https://www.infoarena.ro/problema/dfs), [Dijkstra](https://www.infoarena.ro/problema/dijkstra), [Deque](https://www.infoarena.ro/problema/deque), [Rucsac](https://www.infoarena.ro/problema/rucsac), [APM](https://www.infoarena.ro/problema/apm) și [Arbint](https://www.infoarena.ro/problema/arbint).
