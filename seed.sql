INSERT INTO users (username,email,password_hash,role,is_verified_teacher,bio) VALUES
('prof_popescu','prof_popescu@example.invalid','demo-pending','teacher',true,'Profesor de informatică.'),
('andrei_ix','andrei_ix@example.invalid','demo-pending','student',false,'Elev în clasa a IX-a.')
ON CONFLICT DO NOTHING;

INSERT INTO problems (slug,title,infoarena_url,io_files,difficulty_level,difficulty_stars,category,time_limit,memory_limit,time_complexity,memory_complexity) VALUES
('cmmdc','CMMDC','https://www.infoarena.ro/problema/cmmdc','cmmdc.in / cmmdc.out','incepator',1,'Matematică','0,05 s','64 MiB','O(log min(a, b))','O(1)'),
('cautbin','Căutare binară','https://www.infoarena.ro/problema/cautbin','cautbin.in / cautbin.out','intermediar',2,'Căutare','0,25 s','5 MiB','O(N + M log N)','O(N)'),
('ciur','Ciurul lui Eratostene','https://www.infoarena.ro/problema/ciur','ciur.in / ciur.out','incepator',2,'Numere prime','0,05 s','7 MiB','O(N log log N)','O(N) biți la limita problemei')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO articles (problem_id,author_id,summary,content_html,cpp_code,visualizer_type,visualizer_config)
SELECT p.id, u.id, s.summary, s.html, s.cpp, s.kind, s.config::jsonb
FROM (VALUES
('cmmdc','Calculează cel mai mare divizor comun prin împărțiri cu rest.',
$html$<ol><li>Citește a și b. Cât timp b este nenul, calculează r = a % b.</li><li>Înlocuiește perechea cu (b, r). Divizorii comuni se păstrează fiindcă r = a − q·b, iar a = q·b + r.</li><li>Când b devine zero, a este CMMDC. Dacă a este 1, numerele sunt prime între ele și evaluatorul cere să scrii 0.</li></ol><p>Exemplu: (8, 12) → (12, 8) → (8, 4) → (4, 0). Scriem 4.</p>$html$,
$cpp$#include <fstream>

int main() {
    std::ifstream in("cmmdc.in");
    std::ofstream out("cmmdc.out");
    long long a, b;
    in >> a >> b;
    while (b != 0) {
        long long r = a % b;
        a = b;
        b = r;
    }
    out << (a == 1 ? 0 : a) << '\n';
}$cpp$,'euclid','{"a":8,"b":12}'),
('cautbin','Găsește poziții la stânga sau la dreapta valorii căutate într-un vector sortat.',
$html$<ol><li>Păstrează un interval de indici și verifică elementul de la mijloc. Pentru tipurile 0 și 1, când valoarea este ≤ x, salvează poziția și continuă la dreapta. Altfel continuă la stânga.</li><li>Pentru tipul 2, când valoarea este ≥ x, salvează poziția și continuă la stânga. Altfel continuă la dreapta.</li><li>La tipul 0 verifică egalitatea pentru candidatul final. Dacă valoarea lipsește, scrie −1. Pozițiile încep de la 1.</li></ol><p>În vectorul [1, 3, 3, 3, 5], pentru x = 3, tipurile 0, 1 și 2 dau 4, 4 și 2.</p>$html$,
$cpp$#include <fstream>
#include <vector>

int main() {
    std::ifstream in("cautbin.in");
    std::ofstream out("cautbin.out");
    int n, m;
    in >> n;
    std::vector<int> v(n + 1);
    for (int i = 1; i <= n; ++i) in >> v[i];
    in >> m;
    while (m--) {
        int type, x;
        in >> type >> x;
        int left = 1, right = n, answer = -1;
        while (left <= right) {
            int mid = left + (right - left) / 2;
            if (type == 2) {
                if (v[mid] >= x) {
                    answer = mid;
                    right = mid - 1;
                } else left = mid + 1;
            } else {
                if (v[mid] <= x) {
                    answer = mid;
                    left = mid + 1;
                } else right = mid - 1;
            }
        }
        if (type == 0 && answer != -1 && v[answer] != x) answer = -1;
        out << answer << '\n';
    }
}$cpp$,'binary_search','{"values":[1,3,3,3,5,8,13],"target":3,"query":0}'),
('ciur','Numără primele până la N marcând multiplii într-un bitset.',
$html$<ol><li>Pornește cu numerele 2…N nemarcate. Dacă i este nemarcat, i este prim.</li><li>Marchează i², i² + i și ceilalți multipli până la N. Multiplii mai mici ai lui i au deja un factor prim mai mic.</li><li>Oprește marcarea când i² depășește N. Orice număr compus are un factor prim cel mult egal cu rădăcina sa. Numără numerele rămase nemarcate între 2 și N.</li></ol><p>Pentru N = 10 rămân 2, 3, 5 și 7. Afișăm 4.</p>$html$,
$cpp$#include <bitset>
#include <fstream>

constexpr int MAX_N = 2000000;
std::bitset<MAX_N + 1> composite;

int main() {
    std::ifstream in("ciur.in");
    std::ofstream out("ciur.out");
    int n;
    in >> n;
    for (int i = 2; i * i <= n; ++i)
        if (!composite[i])
            for (int j = i * i; j <= n; j += i) composite.set(j);
    int count = 0;
    for (int i = 2; i <= n; ++i) count += !composite[i];
    out << count << '\n';
}$cpp$,'sieve','{"n":30}')
) AS s(slug,summary,html,cpp,kind,config)
JOIN problems p ON p.slug = s.slug
CROSS JOIN users u
WHERE u.username = 'prof_popescu' AND u.email = 'prof_popescu@example.invalid'
ON CONFLICT (problem_id) DO NOTHING;

WITH question AS (
  INSERT INTO comments (problem_id,user_id,content)
  SELECT p.id,u.id,'De ce afișăm 0 pentru 9 și 14 dacă Euclid întoarce 1?'
  FROM problems p CROSS JOIN users u
  WHERE p.slug = 'cmmdc' AND u.username = 'andrei_ix' AND u.email = 'andrei_ix@example.invalid'
  AND NOT EXISTS (SELECT 1 FROM comments WHERE problem_id = p.id AND user_id = u.id
    AND content = 'De ce afișăm 0 pentru 9 și 14 dacă Euclid întoarce 1?')
  RETURNING id,problem_id
)
INSERT INTO comments (problem_id,user_id,parent_id,content,is_pinned_by_teacher)
SELECT q.problem_id,u.id,q.id,'CMMDC este 1, dar enunțul cere explicit să afișăm 0 pentru numere prime între ele.',true
FROM question q CROSS JOIN users u
WHERE u.username = 'prof_popescu' AND u.email = 'prof_popescu@example.invalid';

INSERT INTO problems (slug,title,infoarena_url,io_files,difficulty_level,difficulty_stars,category,time_limit,memory_limit,time_complexity,memory_complexity) VALUES
('bfs','Parcurgere în lățime','https://www.infoarena.ro/problema/bfs','bfs.in / bfs.out','intermediar',2,'Grafuri','0,525 s','512 MiB','O(N + M)','O(N + M)'),
('scmax','Subșir crescător maximal','https://www.infoarena.ro/problema/scmax','scmax.in / scmax.out','intermediar',3,'Programare dinamică','0,15 s','36 MiB','O(N log N)','O(N)')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO articles (problem_id,author_id,summary,content_html,cpp_code,visualizer_type,visualizer_config)
SELECT p.id,u.id,s.summary,s.html,s.cpp,s.kind,s.config::jsonb
FROM (VALUES
('bfs','Determină numărul minim de arce de la nodul sursă la fiecare nod al grafului.',
$html$<ol><li>Stochează arcele în liste de adiacență. Inițializează distanțele cu −1, pune sursa în coadă și stabilește distanța ei la 0.</li><li>Scoate primul nod din coadă. Pentru fiecare vecin cu distanța −1, stabilește distanța la cea a nodului curent plus 1, apoi adaugă vecinul în coadă.</li><li>Coada procesează nodurile în ordinea crescătoare a distanțelor. Prima descoperire a unui nod fixează astfel drumul minim. Nodurile inaccesibile rămân la −1.</li></ol><p>În graful din simulator, din nodul 1 obținem distanțele 0, 1, 1, 2, 3.</p>$html$,
$cpp$#include <fstream>
#include <queue>
#include <vector>

int main() {
    std::ifstream in("bfs.in");
    std::ofstream out("bfs.out");
    int n, m, start;
    in >> n >> m >> start;
    std::vector<std::vector<int>> adjacency(n + 1);
    for (int i = 0; i < m; ++i) {
        int from, to;
        in >> from >> to;
        adjacency[from].push_back(to);
    }
    std::vector<int> distance(n + 1, -1);
    std::queue<int> queue;
    distance[start] = 0;
    queue.push(start);
    while (!queue.empty()) {
        int current = queue.front();
        queue.pop();
        for (int next : adjacency[current]) {
            if (distance[next] != -1) continue;
            distance[next] = distance[current] + 1;
            queue.push(next);
        }
    }
    for (int i = 1; i <= n; ++i) out << distance[i] << (i == n ? '\n' : ' ');
}$cpp$,'bfs_graph','{"nodes":[{"id":1,"x":45,"y":80},{"id":2,"x":155,"y":35},{"id":3,"x":155,"y":125},{"id":4,"x":270,"y":80},{"id":5,"x":380,"y":80}],"edges":[[1,2],[1,3],[2,4],[3,4],[4,5]],"start":1,"directed":true}'),
('scmax','Găsește lungimea și elementele unui subșir strict crescător de lungime maximă.',
$html$<ol><li>Notăm cu dp[i] lungimea maximă a unui subșir care se termină la i. Inițial, dp[i] = 1. Pentru fiecare j &lt; i cu v[j] &lt; v[i], actualizăm dp[i] cu maximul dintre valoarea curentă și dp[j] + 1.</li><li>Reținem indicele anterior la fiecare îmbunătățire. Pornim de la poziția cu dp maxim și urmărim predecesorii pentru a reconstrui subșirul. Simulatorul ilustrează această metodă în O(N²).</li><li>Pentru N mare, păstrăm indicele celei mai mici valori finale pentru fiecare lungime. Căutăm binar prima valoare finală ≥ v[i], apoi o înlocuim sau extindem vectorul. Egalitatea nu extinde un subșir strict crescător. Predecesorii permit reconstrucția în varianta O(N log N).</li></ol><p>Pentru [24, 12, 15, 15, 19], răspunsul poate fi [12, 15, 19], cu lungimea 3.</p>$html$,
$cpp$#include <algorithm>
#include <fstream>
#include <vector>

int main() {
    std::ifstream in("scmax.in");
    std::ofstream out("scmax.out");
    int n;
    in >> n;
    std::vector<int> values(n), previous(n, -1), ends;
    for (int i = 0; i < n; ++i) {
        in >> values[i];
        auto position = std::lower_bound(ends.begin(), ends.end(), values[i],
            [&](int index, int value) { return values[index] < value; });
        if (position != ends.begin()) previous[i] = *(position - 1);
        if (position == ends.end()) ends.push_back(i);
        else *position = i;
    }
    std::vector<int> answer;
    for (int i = ends.back(); i != -1; i = previous[i]) answer.push_back(values[i]);
    std::reverse(answer.begin(), answer.end());
    out << answer.size() << '\n';
    for (std::size_t i = 0; i < answer.size(); ++i)
        out << answer[i] << (i + 1 == answer.size() ? '\n' : ' ');
}$cpp$,'dp_lis','{"values":[24,12,15,15,19]}')
) AS s(slug,summary,html,cpp,kind,config)
JOIN problems p ON p.slug = s.slug
CROSS JOIN users u
WHERE u.username = 'prof_popescu' AND u.email = 'prof_popescu@example.invalid'
ON CONFLICT (problem_id) DO NOTHING;

INSERT INTO problems (slug,title,infoarena_url,io_files,difficulty_level,difficulty_stars,category,time_limit,memory_limit,time_complexity,memory_complexity,curriculum_tag) VALUES
('algsort','Sortare prin interclasare','https://www.infoarena.ro/problema/algsort','algsort.in / algsort.out','incepator',2,'Sortare','0,45 s','12 MiB','O(N log N)','O(N)','Clasa a X-a · Divide et Impera'),
('permutari','Generarea permutărilor','https://www.infoarena.ro/problema/permutari','permutari.in / permutari.out','intermediar',2,'Backtracking','0,15 s','20 MiB','O(N · N!)','O(N)','Clasa a XI-a · Backtracking'),
('dfs','Parcurgere în adâncime și componente conexe','https://www.infoarena.ro/problema/dfs','dfs.in / dfs.out','intermediar',2,'Grafuri','0,1 s','512 MiB','O(N + M)','O(N + M)','Clasa a XI-a · Grafuri'),
('dijkstra','Drumuri de cost minim','https://www.infoarena.ro/problema/dijkstra','dijkstra.in / dijkstra.out','avansat',3,'Grafuri ponderate','0,5 s','12 MiB','O(M log N)','O(N + M)','Clasa a XI-a · OJI · Grafuri ponderate')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO articles (problem_id,author_id,summary,content_html,cpp_code,python_code,visualizer_type,visualizer_config)
SELECT p.id,u.id,s.summary,s.html,s.cpp,s.python,s.kind,s.config::jsonb
FROM (VALUES
('algsort','Împarte vectorul în jumătăți și interclasează intervalele deja sortate.',
$html$<ol><li>Împarte vectorul în două până când fiecare interval conține cel mult un element.</li><li>Parcurge cele două jumătăți sortate cu indicii i și j. Adaugă valoarea mai mică la rezultatul temporar și avansează indicele ei. La egalitate, alege din stânga pentru a păstra ordinea relativă.</li><li>Când o jumătate se termină, copiază restul celeilalte, apoi mută rezultatul în intervalul original. Fiecare nivel prelucrează O(N) elemente și sunt O(log N) niveluri.</li></ol><p>Pentru [4, 1, 7, 5, 1, 3], rezultatul este [1, 1, 3, 4, 5, 7].</p>$html$,
$cpp$#include <algorithm>
#include <fstream>
#include <vector>

void merge_sort(std::vector<int>& values, std::vector<int>& buffer, int left, int right) {
    if (right - left < 2) return;
    int mid = left + (right - left) / 2;
    merge_sort(values, buffer, left, mid);
    merge_sort(values, buffer, mid, right);
    std::merge(values.begin() + left, values.begin() + mid,
               values.begin() + mid, values.begin() + right, buffer.begin() + left);
    std::copy(buffer.begin() + left, buffer.begin() + right, values.begin() + left);
}

int main() {
    std::ifstream in("algsort.in");
    std::ofstream out("algsort.out");
    int n;
    in >> n;
    std::vector<int> values(n), buffer(n);
    for (int& value : values) in >> value;
    merge_sort(values, buffer, 0, n);
    for (int i = 0; i < n; ++i) out << values[i] << (i + 1 == n ? '\n' : ' ');
}
$cpp$,
$python$def merge_sort(values):
    size = len(values)
    buffer = [0] * size
    width = 1
    while width < size:
        for left in range(0, size, 2 * width):
            mid = min(left + width, size)
            right = min(left + 2 * width, size)
            i, j, k = left, mid, left
            while i < mid and j < right:
                if values[i] <= values[j]:
                    buffer[k] = values[i]
                    i += 1
                else:
                    buffer[k] = values[j]
                    j += 1
                k += 1
            buffer[k:right] = values[i:mid] if i < mid else values[j:right]
        values, buffer = buffer, values
        width *= 2
    return values


with open("algsort.in", "rb") as source:
    n = int(source.readline())
    values = list(map(int, source.read().split()))

with open("algsort.out", "w") as target:
    target.write(" ".join(map(str, merge_sort(values))) + "\n")
$python$,'merge_sort','{"values":[38,27,43,3,9,82,10]}'),
('permutari','Generează toate permutările mulțimii 1…N în ordine lexicografică.',
$html$<ol><li>Stiva st[] conține prefixul permutării, iar uz[] marchează valorile deja alese.</li><li>Pentru poziția curentă, încearcă valorile 1…N în ordine. Dacă o valoare este liberă, marcheaz-o, adaug-o în stivă și continuă recursiv.</li><li>Când stiva are N elemente, scrie permutarea. La revenire eliberează ultima alegere, ca să poată fi folosită în alt prefix.</li></ol><p>Explorarea candidaților în ordine crescătoare produce direct ordinea lexicografică. Scrierea celor N! soluții costă O(N · N!).</p>$html$,
$cpp$#include <fstream>
#include <vector>

void generate(int n, std::vector<int>& sequence, std::vector<bool>& used, std::ofstream& out) {
    if (static_cast<int>(sequence.size()) == n) {
        for (int i = 0; i < n; ++i) out << sequence[i] << (i + 1 == n ? '\n' : ' ');
        return;
    }
    for (int value = 1; value <= n; ++value) {
        if (used[value]) continue;
        used[value] = true;
        sequence.push_back(value);
        generate(n, sequence, used, out);
        sequence.pop_back();
        used[value] = false;
    }
}

int main() {
    std::ifstream in("permutari.in");
    std::ofstream out("permutari.out");
    int n;
    in >> n;
    std::vector<int> sequence;
    std::vector<bool> used(n + 1);
    generate(n, sequence, used, out);
}
$cpp$,
$python$def permutations(n):
    sequence = []
    used = [False] * (n + 1)

    def visit():
        if len(sequence) == n:
            yield " ".join(map(str, sequence)) + "\n"
            return
        for value in range(1, n + 1):
            if used[value]:
                continue
            used[value] = True
            sequence.append(value)
            yield from visit()
            sequence.pop()
            used[value] = False

    yield from visit()


with open("permutari.in") as source:
    n = int(source.readline())

with open("permutari.out", "w") as target:
    target.writelines(permutations(n))
$python$,'backtracking_perm','{"n":3}'),
('dfs','Numără componentele conexe ale unui graf neorientat folosind DFS.',
$html$<ol><li>Adaugă fiecare muchie în ambele liste de adiacență.</li><li>Parcurge toate nodurile. Pentru fiecare nod încă nevizitat, începe o nouă componentă și vizitează în adâncime vecinii nemarcați.</li><li>Simulatorul arată stiva apelurilor. În soluțiile de mai jos folosim o stivă explicită și marcăm nodul când îl punem în stivă, pentru a evita inserările repetate și adâncimea mare a recursiei.</li></ol><p>În exemplul din simulator, nodurile formează trei componente, inclusiv un nod izolat.</p>$html$,
$cpp$#include <fstream>
#include <vector>

int main() {
    std::ifstream in("dfs.in");
    std::ofstream out("dfs.out");
    int n, m;
    in >> n >> m;
    std::vector<std::vector<int>> adjacency(n + 1);
    while (m--) {
        int a, b;
        in >> a >> b;
        adjacency[a].push_back(b);
        adjacency[b].push_back(a);
    }
    std::vector<bool> seen(n + 1);
    std::vector<int> stack;
    int components = 0;
    for (int start = 1; start <= n; ++start) {
        if (seen[start]) continue;
        ++components;
        seen[start] = true;
        stack.push_back(start);
        while (!stack.empty()) {
            int node = stack.back();
            stack.pop_back();
            for (int next : adjacency[node]) {
                if (seen[next]) continue;
                seen[next] = true;
                stack.push_back(next);
            }
        }
    }
    out << components << '\n';
}
$cpp$,
$python$with open("dfs.in", "rb") as source:
    n, m = map(int, source.readline().split())
    adjacency = [[] for _ in range(n + 1)]
    for _ in range(m):
        a, b = map(int, source.readline().split())
        adjacency[a].append(b)
        adjacency[b].append(a)

seen = bytearray(n + 1)
components = 0
for start in range(1, n + 1):
    if seen[start]:
        continue
    components += 1
    seen[start] = 1
    stack = [start]
    while stack:
        for neighbor in adjacency[stack.pop()]:
            if not seen[neighbor]:
                seen[neighbor] = 1
                stack.append(neighbor)

with open("dfs.out", "w") as target:
    target.write(f"{components}\n")
$python$,'dfs_graph','{}'),
('dijkstra','Calculează distanțele minime din nodul 1 într-un graf orientat cu ponderi nenegative.',
$html$<ol><li>Inițializează distanțele cu ∞. Pune în min-heap perechea (0, 1) și fixează d[1] = 0.</li><li>Extrage perechea cu distanța minimă. Dacă valoarea diferă de distanța curentă a nodului, intrarea este veche și se ignoră.</li><li>Pentru fiecare arc u → v cu costul c, dacă d[u] + c &lt; d[v], actualizează d[v] și inserează noua pereche în heap. Ponderile nenegative permit fixarea distanței la prima extragere validă.</li></ol><p>Fișierul de ieșire conține distanțele către nodurile 2…N. Pentru un nod inaccesibil scriem 0. Timpul include inițializarea și afișarea celor N noduri, pe lângă lucrul cu heap-ul.</p>$html$,
$cpp$#include <fstream>
#include <functional>
#include <queue>
#include <utility>
#include <vector>

int main() {
    std::ifstream in("dijkstra.in");
    std::ofstream out("dijkstra.out");
    int n, m;
    in >> n >> m;
    std::vector<std::vector<std::pair<int, int>>> adjacency(n + 1);
    while (m--) {
        int a, b, weight;
        in >> a >> b >> weight;
        adjacency[a].emplace_back(b, weight);
    }
    using Entry = std::pair<long long, int>;
    constexpr long long infinity = 1LL << 60;
    std::vector<long long> distance(n + 1, infinity);
    std::priority_queue<Entry, std::vector<Entry>, std::greater<Entry>> heap;
    distance[1] = 0;
    heap.emplace(0, 1);
    while (!heap.empty()) {
        auto [cost, node] = heap.top();
        heap.pop();
        if (cost != distance[node]) continue;
        for (auto [next, weight] : adjacency[node]) {
            if (cost + weight >= distance[next]) continue;
            distance[next] = cost + weight;
            heap.emplace(distance[next], next);
        }
    }
    for (int i = 2; i <= n; ++i) out << (distance[i] == infinity ? 0 : distance[i]) << (i == n ? '\n' : ' ');
    if (n == 1) out << '\n';
}
$cpp$,
$python$from heapq import heappop, heappush
from math import inf

with open("dijkstra.in", "rb") as source:
    n, m = map(int, source.readline().split())
    adjacency = [[] for _ in range(n + 1)]
    for _ in range(m):
        a, b, weight = map(int, source.readline().split())
        adjacency[a].append((b, weight))

distance = [inf] * (n + 1)
distance[1] = 0
queue = [(0, 1)]
while queue:
    cost, node = heappop(queue)
    if cost != distance[node]:
        continue
    for neighbor, weight in adjacency[node]:
        candidate = cost + weight
        if candidate < distance[neighbor]:
            distance[neighbor] = candidate
            heappush(queue, (candidate, neighbor))

with open("dijkstra.out", "w") as target:
    target.write(" ".join(str(0 if value == inf else value) for value in distance[2:]) + "\n")
$python$,'dijkstra_graph','{}')
) AS s(slug,summary,html,cpp,python,kind,config)
JOIN problems p ON p.slug = s.slug
CROSS JOIN users u
WHERE u.username = 'prof_popescu' AND u.email = 'prof_popescu@example.invalid'
ON CONFLICT (problem_id) DO NOTHING;

INSERT INTO problems (slug,title,infoarena_url,io_files,difficulty_level,difficulty_stars,category,time_limit,memory_limit,time_complexity,memory_complexity,curriculum_tag) VALUES
('deque','Minimul pe ferestre glisante','https://www.infoarena.ro/problema/deque','deque.in / deque.out','intermediar',2,'Stivă și coadă','1,225 s','64 MiB','O(N)','O(N)','Clasa a IX-a · OJI · Stivă și Coadă'),
('rucsac','Problema rucsacului 0/1','https://www.infoarena.ro/problema/rucsac','rucsac.in / rucsac.out','intermediar',3,'Programare dinamică','0,2 s','12 MiB','O(N · G)','O(G)','Clasa a X-a · OJI · Programare Dinamică'),
('apm','Arbore parțial de cost minim','https://www.infoarena.ro/problema/apm','apm.in / apm.out','avansat',3,'Grafuri ponderate','0,5 s','64 MiB','O(M log M)','O(N + M)','Clasa a XI-a · OJI · Grafuri ponderate'),
('arbint','Arbori de intervale','https://www.infoarena.ro/problema/arbint','arbint.in / arbint.out','avansat',4,'Arbori de intervale','0,25 s','35,625 MiB','O(M log N)','O(N)','OJI / ONI · Structuri de date')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO articles (problem_id,author_id,summary,content_html,cpp_code,python_code,visualizer_type,visualizer_config)
SELECT p.id,u.id,s.summary,s.html,s.cpp,s.python,s.kind,s.config::jsonb
FROM (VALUES
('deque','Calculează suma minimelor din toate subsecvențele de lungime K cu o coadă monotonă.',
$html$<ol><li>În coadă păstrăm perechi (indice, valoare), cu indicii în ordinea parcurgerii și valorile în ordine crescătoare.</li><li>Înainte să adăugăm un element, scoatem din față indicii ieșiți din fereastră. Din spate scoatem valorile mai mari sau egale cu valoarea nouă: elementul nou este cel puțin la fel de mic și rămâne mai mult timp în fereastră.</li><li>Când fereastra are K elemente, adunăm valoarea din fața cozii. Fiecare indice intră și iese cel mult o dată. Suma se ține pe 64 de biți în C++.</li></ol><p>Coada păstrează cel mult K elemente, deci memoria auxiliară este O(K), cu limita superioară O(N).</p>$html$,
$cpp$#include <deque>
#include <fstream>
#include <utility>

int main() {
    std::ifstream in("deque.in");
    std::ofstream out("deque.out");
    int n, k;
    in >> n >> k;
    std::deque<std::pair<int, int>> queue;
    long long total = 0;
    for (int i = 0, value; i < n; ++i) {
        in >> value;
        while (!queue.empty() && queue.front().first <= i - k) queue.pop_front();
        while (!queue.empty() && queue.back().second >= value) queue.pop_back();
        queue.emplace_back(i, value);
        if (i + 1 >= k) total += queue.front().second;
    }
    out << total << '\n';
}
$cpp$,
$python$from collections import deque

with open("deque.in", "rb") as source:
    n, k = map(int, source.readline().split())
    queue = deque()
    total = 0
    for i, line in enumerate(source):
        value = int(line)
        while queue and queue[0][0] <= i - k:
            queue.popleft()
        while queue and queue[-1][1] >= value:
            queue.pop()
        queue.append((i, value))
        if i + 1 >= k:
            total += queue[0][1]

with open("deque.out", "w") as target:
    target.write(f"{total}\n")
$python$,'sliding_deque','{"values":[5,2,4,1,6,3,2],"k":3}'),
('rucsac','Alege un subset de obiecte cu profit maxim și cu greutatea totală cel mult G.',
$html$<ol><li>Folosim dp[w] pentru profitul maxim care încape într-un rucsac de capacitate w. La început, toate stările sunt zero.</li><li>Pentru obiectul de greutate g și profit p, comparăm păstrarea stării dp[w] cu alegerea obiectului peste starea dp[w − g]. Luăm maximul celor două.</li><li>Parcurgem capacitățile de la G spre g. Starea din dreapta ecuației aparține astfel pasului anterior și fiecare obiect este folosit cel mult o dată. Răspunsul se află în dp[G].</li></ol><p>Cu obiectele (1,1), (3,4), (4,5), (5,7) și G = 7 putem obține profitul 9.</p>$html$,
$cpp$#include <algorithm>
#include <fstream>
#include <vector>

int main() {
    std::ifstream in("rucsac.in");
    std::ofstream out("rucsac.out");
    int n, capacity;
    in >> n >> capacity;
    std::vector<int> dp(capacity + 1);
    while (n--) {
        int weight, profit;
        in >> weight >> profit;
        for (int w = capacity; w >= weight; --w)
            dp[w] = std::max(dp[w], dp[w - weight] + profit);
    }
    out << dp[capacity] << '\n';
}
$cpp$,
$python$with open("rucsac.in", "rb") as source:
    n, capacity = map(int, source.readline().split())
    dp = [0] * (capacity + 1)
    for _ in range(n):
        weight, profit = map(int, source.readline().split())
        for w in range(capacity, weight - 1, -1):
            candidate = dp[w - weight] + profit
            if candidate > dp[w]:
                dp[w] = candidate

with open("rucsac.out", "w") as target:
    target.write(f"{dp[capacity]}\n")
$python$,'dp_knapsack','{"items":[[1,1],[3,4],[4,5],[5,7]],"capacity":7}'),
('apm','Construiește un arbore de cost minim folosind Kruskal și mulțimi disjuncte.',
$html$<ol><li>Sortăm muchiile în ordine crescătoare după cost. Inițial, fiecare nod este propria componentă.</li><li>O structură DSU află reprezentantul fiecărui capăt. Dacă reprezentanții coincid, muchia ar închide un ciclu. Altfel, o alegem și reunim componentele. Compresia căii și reunirea după dimensiune fac operațiile DSU eficiente.</li><li>După N − 1 alegeri, scriem costul, numărul de muchii și perechile de capete. La fiecare pas, muchia cea mai ieftină care traversează separarea dintre componente poate fi inclusă într-un arbore minim.</li></ol><p>Prim este o altă abordare: extinde un singur arbore cu muchia eligibilă cea mai ieftină. Simulatorul urmărește ordinea lui Kruskal.</p>$html$,
$cpp$#include <algorithm>
#include <fstream>
#include <numeric>
#include <tuple>
#include <utility>
#include <vector>

class DisjointSet {
    std::vector<int> parent, size;
public:
    explicit DisjointSet(int n) : parent(n + 1), size(n + 1, 1) {
        std::iota(parent.begin(), parent.end(), 0);
    }
    int root(int node) {
        while (parent[node] != node) {
            parent[node] = parent[parent[node]];
            node = parent[node];
        }
        return node;
    }
    bool unite(int a, int b) {
        a = root(a);
        b = root(b);
        if (a == b) return false;
        if (size[a] < size[b]) std::swap(a, b);
        parent[b] = a;
        size[a] += size[b];
        return true;
    }
};

int main() {
    std::ifstream in("apm.in");
    std::ofstream out("apm.out");
    int n, m;
    in >> n >> m;
    std::vector<std::tuple<int, int, int>> edges;
    edges.reserve(m);
    for (int i = 0; i < m; ++i) {
        int a, b, cost;
        in >> a >> b >> cost;
        edges.emplace_back(cost, a, b);
    }
    std::sort(edges.begin(), edges.end());
    DisjointSet dsu(n);
    std::vector<std::pair<int, int>> picked;
    long long total = 0;
    for (auto [cost, a, b] : edges) {
        if (!dsu.unite(a, b)) continue;
        picked.emplace_back(a, b);
        total += cost;
        if (picked.size() == static_cast<std::size_t>(n - 1)) break;
    }
    out << total << '\n' << picked.size() << '\n';
    for (auto [a, b] : picked) out << a << ' ' << b << '\n';
}
$cpp$,
$python$with open("apm.in", "rb") as source:
    n, m = map(int, source.readline().split())
    edges = []
    for _ in range(m):
        a, b, cost = map(int, source.readline().split())
        edges.append((cost, a, b))

parent = list(range(n + 1))
size = [1] * (n + 1)


def root(node):
    while parent[node] != node:
        parent[node] = parent[parent[node]]
        node = parent[node]
    return node


edges.sort()
picked = []
total = 0
for cost, a, b in edges:
    u, v = root(a), root(b)
    if u == v:
        continue
    if size[u] < size[v]:
        u, v = v, u
    parent[v] = u
    size[u] += size[v]
    total += cost
    picked.append((a, b))
    if len(picked) == n - 1:
        break

with open("apm.out", "w") as target:
    target.write(f"{total}\n{len(picked)}\n")
    for a, b in picked:
        target.write(f"{a} {b}\n")
$python$,'mst_graph','{}'),
('arbint','Interoghează maximul pe interval și schimbă valori punctuale în timp logaritmic.',
$html$<ol><li>Frunzele țin elementele vectorului. Fiecare nod intern ține maximul celor doi fii. Construirea de jos în sus costă O(N).</li><li>La interogare, compunem răspunsul din intervale ale arborelui care acoperă exact intervalul cerut. Folosim direct maximul nodurilor acoperite integral.</li><li>La actualizare, schimbăm frunza și recalculăm maximele în urcare până la rădăcină. Fiecare operație costă O(log N).</li></ol><p>Simulatorul folosește un arbore de 8 valori. Implementările iterative folosesc intervale semi-deschise și tratează și dimensiunile care nu sunt puteri ale lui 2.</p>$html$,
$cpp$#include <algorithm>
#include <fstream>
#include <vector>

int main() {
    std::ifstream in("arbint.in");
    std::ofstream out("arbint.out");
    int n, m;
    in >> n >> m;
    std::vector<int> tree(2 * n);
    for (int i = n; i < 2 * n; ++i) in >> tree[i];
    for (int i = n - 1; i > 0; --i) tree[i] = std::max(tree[2 * i], tree[2 * i + 1]);
    while (m--) {
        int kind, a, b;
        in >> kind >> a >> b;
        if (kind == 1) {
            int position = a - 1 + n;
            tree[position] = b;
            for (position /= 2; position > 0; position /= 2)
                tree[position] = std::max(tree[2 * position], tree[2 * position + 1]);
        } else {
            int left = a - 1 + n, right = b + n, answer = 0;
            while (left < right) {
                if (left % 2) answer = std::max(answer, tree[left++]);
                if (right % 2) answer = std::max(answer, tree[--right]);
                left /= 2;
                right /= 2;
            }
            out << answer << '\n';
        }
    }
}
$cpp$,
$python$with open("arbint.in", "rb") as source, open("arbint.out", "w") as target:
    n, m = map(int, source.readline().split())
    tree = [0] * n + list(map(int, source.readline().split()))
    for index in range(n - 1, 0, -1):
        tree[index] = max(tree[2 * index], tree[2 * index + 1])

    for _ in range(m):
        kind, a, b = map(int, source.readline().split())
        if kind == 1:
            position = a - 1 + n
            tree[position] = b
            position //= 2
            while position:
                tree[position] = max(tree[2 * position], tree[2 * position + 1])
                position //= 2
        else:
            left, right = a - 1 + n, b + n
            answer = 0
            while left < right:
                if left & 1:
                    answer = max(answer, tree[left])
                    left += 1
                if right & 1:
                    right -= 1
                    answer = max(answer, tree[right])
                left //= 2
                right //= 2
            target.write(f"{answer}\n")
$python$,'segment_tree','{"values":[4,3,5,6,1,7,2,8]}')
) AS s(slug,summary,html,cpp,python,kind,config)
JOIN problems p ON p.slug = s.slug
CROSS JOIN users u
WHERE u.username = 'prof_popescu' AND u.email = 'prof_popescu@example.invalid'
ON CONFLICT (problem_id) DO NOTHING;

INSERT INTO lessons
  (slug,grade,unit_order,unit_title,title,summary,content_html,python_code,cpp_school_code,cpp_stl_code,sample_input,related_problem_slugs)
VALUES
  ($lesson$ix-algoritmi-pseudocod-complexitate$lesson$, $lesson$IX$lesson$, 1, $lesson$Algoritmi și date simple$lesson$, $lesson$Elaborarea programelor, pseudocod și complexitate$lesson$, $lesson$De la enunț și date de test la un algoritm măsurabil.$lesson$, $lesson$<p>Începe cu intrările, ieșirea și limitele. Pentru maximul unei liste, gândește-te la cea mai mare notă pe care ai auzit-o până acum. Citește următoarea notă și actualizează maximul numai când găsești o valoare mai mare.</p><p><strong>Invarianta:</strong> după fiecare citire, maximul este cel al valorilor deja citite. O singură parcurgere costă O(N) timp și O(1) memorie auxiliară. Două bucle imbricate care parcurg întreaga listă pot duce la O(N²).</p><p><strong>Atenție:</strong> inițializează cu primul element, nu cu zero. Testează și o listă formată numai din numere negative. Exemplul presupune N ≥ 1 și câte un număr pe linie.</p><h3>Pseudocod</h3><pre><code>citește n, maxim
pentru i ← 2, n execută
    citește x
    dacă x &gt; maxim atunci maxim ← x
scrie maxim</code></pre>$lesson$, $lesson$n = int(input())
best = int(input())
for _ in range(n - 1):
    best = max(best, int(input()))
print(best)
$lesson$, $lesson$#include <iostream>
using namespace std;

int main() {
    int n, best, x;
    cin >> n >> best;
    for (int i = 2; i <= n; ++i) {
        cin >> x;
        if (x > best) best = x;
    }
    cout << best << '\n';
}
$lesson$, $lesson$$lesson$, $lesson$4
-8
-2
-7
-3
$lesson$, $lesson$$lesson$),
  ($lesson$ix-prelucrari-numere-euclid$lesson$, $lesson$IX$lesson$, 1, $lesson$Algoritmi și date simple$lesson$, $lesson$Cifre, divizori, factori primi și algoritmul lui Euclid$lesson$, $lesson$Folosește împărțirea întreagă și restul pentru a prelucra numere.$lesson$, $lesson$<p>În baza B, restul n % B este ultima cifră, iar câtul întreg n div B o elimină. Resturile obținute succesiv se citesc în ordine inversă la conversie. De exemplu, 13 în baza 2 devine 1101.</p><p>Divizorii vin în perechi d și n/d. Testează până la rădăcină și numără pătratul perfect o singură dată. Pentru factori primi, împarte repetat la același d cât timp divide. Dacă la final rămâne un număr mai mare decât 1, este factor prim. Încercarea divizorilor costă O(√n).</p><p>Euclid înlocuiește (a,b) cu (b,a mod b), care are aceiași divizori comuni. Numărul de pași este logaritmic. Exemplul afișează suma cifrelor lui a și CMMDC(a,b) pentru două numere naturale pozitive. În problema CMMDC de pe Infoarena, rezultatul 1 se scrie 0.</p><h3>Pseudocod</h3><pre><code>citește a, b
x ← a; sumă ← 0
cât timp x &gt; 0 execută
    sumă ← sumă + x mod 10
    x ← x div 10
cât timp b ≠ 0 execută
    r ← a mod b; a ← b; b ← r
scrie sumă, a</code></pre>$lesson$, $lesson$a, b = map(int, input().split())
x, total = a, 0
while x:
    x, digit = divmod(x, 10)
    total += digit
while b:
    a, b = b, a % b
print(total, a)
$lesson$, $lesson$#include <iostream>
using namespace std;

int main() {
    long long a, b, sum = 0;
    cin >> a >> b;
    for (long long x = a; x; x /= 10) sum += x % 10;
    while (b) { long long r = a % b; a = b; b = r; }
    cout << sum << ' ' << a << '\n';
}
$lesson$, $lesson$$lesson$, $lesson$126 54
$lesson$, $lesson$cmmdc,ciur$lesson$),
  ($lesson$ix-subprograme-fisiere-text$lesson$, $lesson$IX$lesson$, 2, $lesson$Subprograme și fluxuri$lesson$, $lesson$Subprograme, modularizare și fișiere text$lesson$, $lesson$Izolează o operație și separă calculul de citire și afișare.$lesson$, $lesson$<p>Gândește o funcție ca pe o unealtă cu un contract: ce primește, ce întoarce și în ce condiții funcționează. Programul principal citește datele, apelează funcția și scrie rezultatul. Parametrii prin valoare izolează modificările locale, iar referințele C++ permit modificarea deliberată a argumentelor.</p><p>Într-un program cu fișiere, înlocuiește <code>cin</code> și <code>cout</code> cu <code>ifstream in("date.in")</code> și <code>ofstream out("date.out")</code>. În Python, folosește blocul <code>with open(...) as fisier</code> pentru închidere automată. Exemplul de laborator folosește intrarea standard.</p><p><strong>Atenție:</strong> verifică deschiderea fișierului în programe reale și evită citirea condiționată doar de EOF. Pentru N numere, exemplul are O(N) timp și O(1) memorie auxiliară.</p><h3>Pseudocod</h3><pre><code>funcție par(x): întoarce x mod 2 = 0
citește n; contor ← 0
repetă de n ori
    citește x
    dacă par(x) atunci contor ← contor + 1
scrie contor</code></pre>$lesson$, $lesson$def par(x):
    return x % 2 == 0

n = int(input())
count = 0
for _ in range(n):
    count += par(int(input()))
print(count)
$lesson$, $lesson$#include <iostream>
using namespace std;

bool par(int x) { return x % 2 == 0; }

int main() {
    int n, x, count = 0;
    cin >> n;
    while (n--) { cin >> x; if (par(x)) ++count; }
    cout << count << '\n';
}
$lesson$, $lesson$$lesson$, $lesson$5
4
-3
0
7
8
$lesson$, $lesson$$lesson$),
  ($lesson$ix-liste-stiva-coada-frecvente$lesson$, $lesson$IX$lesson$, 3, $lesson$Modele de date liniare$lesson$, $lesson$Liste, stivă, coadă și vectori de frecvență$lesson$, $lesson$Comparație între LIFO, FIFO și numărare cu acces direct.$lesson$, $lesson$<p>O listă reține valori în ordine. O stivă se comportă ca un teanc de cărți: ultimul intrat iese primul. O coadă respectă ordinea sosirii, ca la o casă de bilete. Operația la capăt este O(1) cu un tablou static și indici sau cu un container potrivit.</p><p>Un vector de frecvențe folosește valoarea ca indice. Dacă domeniul este 0…100, numărăm toate aparițiile în O(N+101). Exemplul afișează prima valoare din coadă, ultima din stivă și frecvența valorii 2. Pentru exemplul C++ folosește 1 ≤ N ≤ 100.</p><p><strong>Atenție:</strong> verifică dacă structura este goală înainte de extragere și dacă valoarea este în domeniul vectorului. În deque putem scoate atât din față, cât și din spate.</p><h3>Pseudocod</h3><pre><code>st ← 0; dr ← 0; frecvențe ← 0
pentru fiecare x execută
    coadă[dr] ← x; dr ← dr + 1
    frecvențe[x] ← frecvențe[x] + 1
scrie coadă[st], coadă[dr − 1], frecvențe[2]</code></pre>$lesson$, $lesson$from collections import deque

n = int(input())
values = list(map(int, input().split()))[:n]
queue = deque(values)
freq = [0] * 101
for x in values:
    freq[x] += 1
print(queue[0], values[-1], freq[2])
$lesson$, $lesson$#include <iostream>
using namespace std;

int values[101], freq[101];
int main() {
    int n;
    cin >> n;
    for (int i = 0; i < n; ++i) { cin >> values[i]; ++freq[values[i]]; }
    cout << values[0] << ' ' << values[n - 1] << ' ' << freq[2] << '\n';
}
$lesson$, $lesson$#include <iostream>
#include <deque>
#include <vector>
using namespace std;

int main() {
    int n, x, freq[101]{};
    deque<int> q;
    vector<int> stack;
    cin >> n;
    while (n--) { cin >> x; q.push_back(x); stack.push_back(x); ++freq[x]; }
    cout << q.front() << ' ' << stack.back() << ' ' << freq[2] << '\n';
}
$lesson$, $lesson$5
2 5 2 4 9
$lesson$, $lesson$deque$lesson$),
  ($lesson$ix-generare-siruri-recurente$lesson$, $lesson$IX$lesson$, 3, $lesson$Modele de date liniare$lesson$, $lesson$Generarea șirurilor și recurențe Fibonacci$lesson$, $lesson$Construiește fiecare termen din valorile deja cunoscute.$lesson$, $lesson$<p>O recurență stabilește termenii de pornire și regula care produce următorul termen. Pentru Fibonacci folosim F₀=0, F₁=1 și Fᵢ=Fᵢ₋₁+Fᵢ₋₂. Două variabile joacă rolul unei ferestre care se mută în șir.</p><p>Dacă scriem primii N termeni, lucrul este O(N), iar memoria auxiliară rămâne O(1). Recursia directă recalculează aceiași termeni de multe ori, ceea ce o face exponențială.</p><p><strong>Atenție:</strong> nu actualiza prima variabilă înainte să salvezi suma. Exemplul C++ folosește un tip de 64 de biți și presupune 1 ≤ N ≤ 90.</p><h3>Pseudocod</h3><pre><code>a ← 0; b ← 1
repetă de n ori
    scrie a
    c ← a + b; a ← b; b ← c</code></pre>$lesson$, $lesson$n = int(input())
a, b = 0, 1
for i in range(n):
    print(a, end="\n" if i + 1 == n else " ")
    a, b = b, a + b
$lesson$, $lesson$#include <iostream>
using namespace std;

int main() {
    int n;
    cin >> n;
    long long a = 0, b = 1;
    for (int i = 0; i < n; ++i) {
        cout << a << (i + 1 == n ? '\n' : ' ');
        long long c = a + b; a = b; b = c;
    }
}
$lesson$, $lesson$$lesson$, $lesson$7
$lesson$, $lesson$$lesson$),
  ($lesson$ix-metode-sortare$lesson$, $lesson$IX$lesson$, 4, $lesson$Ordonarea datelor$lesson$, $lesson$Selecția minimului, bule și sortarea prin numărare$lesson$, $lesson$Alege o metodă în funcție de numărul de elemente și domeniul valorilor.$lesson$, $lesson$<p>La selecție cauți minimul din porțiunea nesortată și îl pui la începutul ei. La metoda bulelor compari vecini și îi schimbi dacă sunt în ordine greșită. Ambele au O(N²) timp în cazul general. Bulele sunt stabile dacă schimbi doar valori strict inversate. Un tur fără schimburi permite oprirea.</p><p>Dacă valorile sunt întregi într-un domeniu mic, numără aparițiile și scrie valorile în ordine. Costul este O(N+K), cu K valori posibile. Exemplul folosește domeniul 0…100.</p><p><strong>Atenție:</strong> sortarea prin numărare nu este potrivită pentru un domeniu uriaș. Ca exercițiu, sortează manual același șir prin selecție și numără comparațiile.</p><h3>Pseudocod</h3><pre><code>pentru fiecare x execută frecvență[x] ← frecvență[x] + 1
pentru x ← 0, 100 execută
    scrie x de frecvență[x] ori</code></pre>$lesson$, $lesson$n = int(input())
freq = [0] * 101
for x in list(map(int, input().split()))[:n]:
    freq[x] += 1
print(*(x for x in range(101) for _ in range(freq[x])))
$lesson$, $lesson$#include <iostream>
using namespace std;

int freq[101];
int main() {
    int n, x, written = 0;
    cin >> n;
    for (int i = 0; i < n; ++i) { cin >> x; ++freq[x]; }
    for (int v = 0; v <= 100; ++v)
        while (freq[v] > 0) { --freq[v]; cout << v << (++written == n ? '\n' : ' '); }
}
$lesson$, $lesson$#include <iostream>
#include <algorithm>
#include <vector>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> v(n);
    for (int& x : v) cin >> x;
    sort(v.begin(), v.end());
    for (int i = 0; i < n; ++i) cout << v[i] << (i + 1 == n ? '\n' : ' ');
}
$lesson$, $lesson$7
6 3 6 0 2 1 4
$lesson$, $lesson$algsort$lesson$),
  ($lesson$x-cautare-binara-interclasare$lesson$, $lesson$X$lesson$, 1, $lesson$Liste ordonate$lesson$, $lesson$Căutare binară și interclasare$lesson$, $lesson$Exploatează ordinea pentru a căuta și combina liste.$lesson$, $lesson$<p>Într-o listă sortată putem înjumătăți intervalul de căutare după fiecare comparație. Pentru prima poziție cu valoare ≥ x, păstrează răspunsul în jumătatea stângă când elementul de mijloc este cel puțin x. Rezultatul este o poziție de inserare, deci verifică egalitatea dacă vrei o potrivire exactă.</p><p>Pentru interclasare, citești primele elemente disponibile din cele două liste și îl emiți pe cel mai mic. Căutarea costă O(log N), iar interclasarea O(N+M). Exemplul caută x în prima listă, cu poziții de la 1 și −1 dacă lipsește, apoi afișează interclasarea. În exemplul C++ fiecare listă are maxim 100000 de elemente.</p><h3>Pseudocod</h3><pre><code>st ← 1; dr ← n + 1
cât timp st &lt; dr execută
    m ← (st + dr) div 2
    dacă a[m] &lt; x atunci st ← m + 1 altfel dr ← m
i ← 1; j ← 1
cât timp cel puțin o listă are valori
    scrie și avansează de la cel mai mic capăt disponibil</code></pre>$lesson$, $lesson$from bisect import bisect_left
from heapq import merge

n, m, x = map(int, input().split())
a = list(map(int, input().split()))[:n]
b = list(map(int, input().split()))[:m]
i = bisect_left(a, x)
print(i + 1 if i < n and a[i] == x else -1)
print(*merge(a, b))
$lesson$, $lesson$#include <iostream>
using namespace std;

int a[100005], b[100005];
int main() {
    int n, m, x;
    cin >> n >> m >> x;
    for (int i = 1; i <= n; ++i) cin >> a[i];
    for (int j = 1; j <= m; ++j) cin >> b[j];
    int st = 1, dr = n + 1;
    while (st < dr) {
        int mid = (st + dr) / 2;
        if (a[mid] < x) st = mid + 1;
        else dr = mid;
    }
    cout << (st <= n && a[st] == x ? st : -1) << '\n';
    for (int i = 1, j = 1, k = 0; i <= n || j <= m; ) {
        int value = (j > m || (i <= n && a[i] <= b[j])) ? a[i++] : b[j++];
        cout << value << (++k == n + m ? '\n' : ' ');
    }
}
$lesson$, $lesson$#include <iostream>
#include <algorithm>
#include <vector>
using namespace std;

int main() {
    int n, m, x;
    cin >> n >> m >> x;
    vector<int> a(n), b(m), result(n + m);
    for (int& v : a) cin >> v;
    for (int& v : b) cin >> v;
    auto p = lower_bound(a.begin(), a.end(), x);
    cout << (p != a.end() && *p == x ? p - a.begin() + 1 : -1) << '\n';
    merge(a.begin(), a.end(), b.begin(), b.end(), result.begin());
    for (int i = 0; i < n + m; ++i) cout << result[i] << (i + 1 == n + m ? '\n' : ' ');
}
$lesson$, $lesson$4 3 3
1 3 3 7
2 3 9
$lesson$, $lesson$cautbin,algsort$lesson$),
  ($lesson$x-multimi-set$lesson$, $lesson$X$lesson$, 2, $lesson$Modele de date neliniare$lesson$, $lesson$Mulțimi și apartenență$lesson$, $lesson$Reprezintă colecții fără duplicate și interoghează apartenența.$lesson$, $lesson$<p>O mulțime seamănă cu o listă de invitați unde numele repetat nu creează o invitație nouă. Reuniunea conține valori din cel puțin una dintre mulțimi, intersecția doar valorile comune, iar diferența le păstrează pe cele din prima și nu din a doua.</p><p>Pentru valorile 0…100, un vector caracteristic răspunde în O(1) la apartenență și folosește O(K) memorie. Un <code>set</code> Python are acces mediu O(1) prin dispersie, iar <code>std::set</code> oferă operații O(log N) și enumerare sortată. Exemplul numără valorile distincte și verifică prezența lui x.</p><p><strong>Atenție:</strong> repetarea unei valori nu schimbă cardinalul, iar ordinea unui <code>set</code> Python nu este ordinea numerică.</p><h3>Pseudocod</h3><pre><code>pentru fiecare v execută prezent[v] ← adevărat
scrie numărul pozițiilor adevărate, prezent[x]</code></pre>$lesson$, $lesson$n, x = map(int, input().split())
values = set(map(int, input().split()))
print(len(values), int(x in values))
$lesson$, $lesson$#include <iostream>
using namespace std;

bool present[101];
int main() {
    int n, x, v, count = 0;
    cin >> n >> x;
    while (n--) { cin >> v; if (!present[v]) { present[v] = true; ++count; } }
    cout << count << ' ' << present[x] << '\n';
}
$lesson$, $lesson$#include <iostream>
#include <set>
using namespace std;

int main() {
    int n, x, v;
    cin >> n >> x;
    set<int> values;
    while (n--) { cin >> v; values.insert(v); }
    cout << values.size() << ' ' << values.count(x) << '\n';
}
$lesson$, $lesson$6 7
4 7 4 2 7 9
$lesson$, $lesson$$lesson$),
  ($lesson$x-siruri-caractere$lesson$, $lesson$X$lesson$, 2, $lesson$Modele de date neliniare$lesson$, $lesson$Șiruri de caractere$lesson$, $lesson$Parcurge textul și distinge terminatorul tabloului de lungimea șirului.$lesson$, $lesson$<p>Un șir este o succesiune de caractere. În Python, <code>str</code> este imuabil. În C++ clasic, un șir <code>char[]</code> se termină cu caracterul nul, pentru care trebuie rezervată o poziție. <code>std::string</code> ține lungimea și permite redimensionarea.</p><p>Numărarea vocalelor dintr-o linie folosește O(N) timp și O(1) memorie de lucru după citirea șirului. Exemplul acceptă o linie de cel mult 200 de caractere ASCII și ignoră diferența dintre majuscule și minuscule.</p><p><strong>Atenție:</strong> citirea cu operatorul &gt;&gt; se oprește la spațiu. Folosește <code>getline</code> pentru propoziții și tratează separat UTF-8 dacă enunțul cere diacritice.</p><h3>Pseudocod</h3><pre><code>citește linie
total ← 0
pentru fiecare caracter c din linie
    dacă minusculă(c) este vocală atunci total ← total + 1
scrie total</code></pre>$lesson$, $lesson$line = input()
print(sum(c.lower() in "aeiou" for c in line))
$lesson$, $lesson$#include <iostream>
using namespace std;

int main() {
    char line[201];
    cin.getline(line, 201);
    int count = 0;
    for (int i = 0; line[i]; ++i) {
        char c = line[i];
        if (c >= 'A' && c <= 'Z') c = c - 'A' + 'a';
        if (c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u') ++count;
    }
    cout << count << '\n';
}
$lesson$, $lesson$#include <iostream>
#include <string>
using namespace std;

int main() {
    string line, vowels = "aeiouAEIOU";
    getline(cin, line);
    int count = 0;
    for (char c : line) if (vowels.find(c) != string::npos) ++count;
    cout << count << '\n';
}
$lesson$, $lesson$Ana are mere
$lesson$, $lesson$$lesson$),
  ($lesson$x-dictionare-asociative$lesson$, $lesson$X$lesson$, 2, $lesson$Modele de date neliniare$lesson$, $lesson$Dicționare și date asociative$lesson$, $lesson$Leagă fiecare cheie de o frecvență sau o altă valoare.$lesson$, $lesson$<p>Într-un dicționar, cauți după cheie, ca în catalogul unei biblioteci după cod. Două actualizări ale aceleiași chei lucrează asupra aceleiași valori. Python folosește <code>dict</code> pentru acces mediu constant. <code>std::map</code> ordonează cheile și are operații O(log N).</p><p>În exemplu cheile sunt coduri între 0 și 100. Putem folosi un tablou static cu acces direct și număra aparițiile în O(N), cu O(101) memorie. Dacă cheile sunt rare într-un domeniu uriaș, preferăm un dicționar.</p><p><strong>Atenție:</strong> distinge o cheie absentă de o cheie asociată valorii zero dacă problema are nevoie de această diferență.</p><h3>Pseudocod</h3><pre><code>citește n, codCăutat
pentru fiecare cod execută frecvență[cod] ← frecvență[cod] + 1
scrie frecvența pentru codCăutat</code></pre>$lesson$, $lesson$n, code = map(int, input().split())
freq = {}
for value in list(map(int, input().split()))[:n]:
    freq[value] = freq.get(value, 0) + 1
print(freq.get(code, 0))
$lesson$, $lesson$#include <iostream>
using namespace std;

int freq[101];
int main() {
    int n, code, value;
    cin >> n >> code;
    while (n--) { cin >> value; ++freq[value]; }
    cout << freq[code] << '\n';
}
$lesson$, $lesson$#include <iostream>
#include <map>
using namespace std;

int main() {
    int n, code, value;
    map<int, int> freq;
    cin >> n >> code;
    while (n--) { cin >> value; ++freq[value]; }
    cout << freq[code] << '\n';
}
$lesson$, $lesson$6 4
8 4 2 4 1 4
$lesson$, $lesson$$lesson$),
  ($lesson$x-modele-mixte-matrice$lesson$, $lesson$X$lesson$, 3, $lesson$Modele mixte$lesson$, $lesson$Matrice, liste de liste și bordare$lesson$, $lesson$Prelucrează vecinii unei celule într-un tablou bidimensional.$lesson$, $lesson$<p>O matrice se adresează prin linie și coloană, ca locurile dintr-o sală. O bordură de zerouri permite acces uniform la coordonatele vecine, inclusiv pentru celulele de la margine. Exemplul folosește maxim 50×50 de celule și însumează cei patru vecini direcți ai celulei (i,j).</p><p>Citirea și stocarea costă O(N·M). O singură interogare a celor patru vecini costă O(1). Bordura este potrivită aici fiindcă zero este neutru pentru adunare.</p><p><strong>Atenție:</strong> în Python, creează fiecare rând separat. Expresia <code>[[0] * m] * n</code> produce aceeași referință de n ori.</p><h3>Pseudocod</h3><pre><code>inițializează matricea cu bordură de zerouri
citește celulele interioare
scrie a[i−1,j] + a[i+1,j] + a[i,j−1] + a[i,j+1]</code></pre>$lesson$, $lesson$n, m = map(int, input().split())
a = [[0] * (m + 2)]
for _ in range(n):
    a.append([0] + list(map(int, input().split())) + [0])
a.append([0] * (m + 2))
i, j = map(int, input().split())
print(a[i-1][j] + a[i+1][j] + a[i][j-1] + a[i][j+1])
$lesson$, $lesson$#include <iostream>
using namespace std;

int a[52][52];
int main() {
    int n, m, i, j;
    cin >> n >> m;
    for (int r = 1; r <= n; ++r)
        for (int c = 1; c <= m; ++c) cin >> a[r][c];
    cin >> i >> j;
    cout << a[i-1][j] + a[i+1][j] + a[i][j-1] + a[i][j+1] << '\n';
}
$lesson$, $lesson$$lesson$, $lesson$2 3
1 2 3
4 5 6
1 1
$lesson$, $lesson$$lesson$),
  ($lesson$x-recursivitate$lesson$, $lesson$X$lesson$, 4, $lesson$Strategii de rezolvare$lesson$, $lesson$Recursivitate și stiva de apeluri$lesson$, $lesson$Spune când se termină subproblema și cum se combină rezultatele.$lesson$, $lesson$<p>Un apel recursiv rezolvă o instanță mai mică a aceleiași probleme. Imaginează-ți o stivă de bilete: fiecare apel suspendat ține parametrul și locul unde va continua după revenire.</p><p>La factorial, 0! = 1 este cazul de bază. Pentru n &gt; 0 apelăm factorial(n−1), apoi înmulțim la revenire. Timpul și memoria stivei sunt O(N). O buclă obține același timp cu O(1) memorie auxiliară.</p><p><strong>Atenție:</strong> arată că apelurile se apropie de baza recursiei. Varianta C++ din exemplu acceptă 0 ≤ N ≤ 20 pentru a evita depășirea tipului.</p><h3>Pseudocod</h3><pre><code>funcție factorial(n)
    dacă n = 0 atunci întoarce 1
    întoarce n × factorial(n − 1)</code></pre>$lesson$, $lesson$def factorial(n):
    if n == 0:
        return 1
    return n * factorial(n - 1)

print(factorial(int(input())))
$lesson$, $lesson$#include <iostream>
using namespace std;

long long factorial(int n) { return n == 0 ? 1 : n * factorial(n - 1); }
int main() {
    int n;
    cin >> n;
    cout << factorial(n) << '\n';
}
$lesson$, $lesson$$lesson$, $lesson$6
$lesson$, $lesson$$lesson$),
  ($lesson$x-divide-et-impera-greedy$lesson$, $lesson$X$lesson$, 4, $lesson$Strategii de rezolvare$lesson$, $lesson$Divide et Impera și metoda Greedy$lesson$, $lesson$Deosebește descompunerea în subprobleme de alegerea locală justificată.$lesson$, $lesson$<p>Divide et Impera împarte problema, rezolvă părțile și combină rezultatele. Merge Sort împarte vectorul în jumătăți și le interclasează în O(N log N). La Hanoi, mutăm N−1 discuri pe tija auxiliară, mutăm discul mare, apoi N−1 pe destinație. Numărul de mutări este 2ⁿ−1.</p><p>La spectacole, alegem activitatea compatibilă care se termină prima. Într-o soluție optimă putem schimba prima activitate cu aceasta fără să stricăm compatibilitatea celor rămase. La rucsacul continuu, ordonăm după raportul profit/greutate și putem lua o fracțiune. Regula nu rezolvă în general rucsacul 0/1.</p><p><strong>Contraexemplu:</strong> pentru monedele 1, 3 și 4, suma 6 obținută greedy este 4+1+1. Soluția optimă este 3+3. Programul de mai jos numără spectacolele cu intervale semi-deschise și cel mult 100 de intervale. Varianta școlară are O(N²) din cauza sortării manuale, iar cea STL O(N log N).</p><h3>Pseudocod</h3><pre><code>sortează spectacolele după ora de final
ultim ← −∞; total ← 0
pentru fiecare spectacol (început, final)
    dacă început ≥ ultim atunci
        ultim ← final; total ← total + 1
scrie total</code></pre>$lesson$, $lesson$n = int(input())
shows = [tuple(map(int, input().split())) for _ in range(n)]
end = float("-inf")
count = 0
for start, stop in sorted(shows, key=lambda show: (show[1], show[0])):
    if start >= end:
        end = stop
        count += 1
print(count)
$lesson$, $lesson$#include <iostream>
#include <climits>
using namespace std;

struct Show { int start, end; } shows[101];
int main() {
    int n, last = INT_MIN, count = 0;
    cin >> n;
    for (int i = 0; i < n; ++i) cin >> shows[i].start >> shows[i].end;
    for (int i = 0; i < n; ++i)
        for (int j = i + 1; j < n; ++j)
            if (shows[j].end < shows[i].end ||
                (shows[j].end == shows[i].end && shows[j].start < shows[i].start)) {
                Show temp = shows[i]; shows[i] = shows[j]; shows[j] = temp;
            }
    for (int i = 0; i < n; ++i)
        if (shows[i].start >= last) { last = shows[i].end; ++count; }
    cout << count << '\n';
}
$lesson$, $lesson$#include <iostream>
#include <algorithm>
#include <climits>
#include <utility>
#include <vector>
using namespace std;

int main() {
    int n, last = INT_MIN, count = 0;
    cin >> n;
    vector<pair<int, int>> shows(n);
    for (auto& [end, start] : shows) cin >> start >> end;
    sort(shows.begin(), shows.end());
    for (auto [end, start] : shows) if (start >= last) { last = end; ++count; }
    cout << count << '\n';
}
$lesson$, $lesson$5
1 4
3 5
0 6
5 7
7 8
$lesson$, $lesson$algsort,rucsac$lesson$),
  ($lesson$xi-backtracking$lesson$, $lesson$XI$lesson$, 1, $lesson$Căutare sistematică$lesson$, $lesson$Backtracking: permutări, combinări și regine$lesson$, $lesson$Construiește soluții candidat și abandonează prefixele imposibile.$lesson$, $lesson$<p>Backtracking explorează un arbore al alegerilor. La fiecare nivel alegem o valoare, verificăm prefixul și continuăm recursiv doar dacă poate deveni soluție. La revenire desfăcem alegerea.</p><p>Pentru permutări, marcăm valorile folosite. Pentru combinări, alegem indici strict crescători și folosim faptul că trebuie să rămână suficiente valori. La N regine punem câte una pe rând, refuzând coloanele ocupate și diagonalele cu aceeași sumă sau diferență între rând și coloană.</p><p>Numai afișarea permutărilor cere O(N·N!). Stiva și marcajele folosesc O(N) memorie auxiliară. Exemplul acceptă 1 ≤ N ≤ 8. Uitarea demarcării la revenire face căutarea incompletă.</p><h3>Pseudocod</h3><pre><code>generează(poziție)
    dacă poziție &gt; n atunci scrie soluția; revino
    pentru fiecare valoare liberă
        marchează și adaugă valoarea
        generează(poziție + 1)
        demarchează și elimină valoarea</code></pre>$lesson$, $lesson$n = int(input())
used = [False] * (n + 1)
stack = []

def generate():
    if len(stack) == n:
        print(*stack)
        return
    for value in range(1, n + 1):
        if not used[value]:
            used[value] = True
            stack.append(value)
            generate()
            stack.pop()
            used[value] = False

generate()
$lesson$, $lesson$#include <iostream>
using namespace std;

int n, v[9];
bool used[9];

void generate(int p) {
    if (p > n) {
        for (int i = 1; i <= n; ++i) cout << v[i] << (i == n ? '\n' : ' ');
        return;
    }
    for (int x = 1; x <= n; ++x) if (!used[x]) {
        used[x] = true; v[p] = x; generate(p + 1); used[x] = false;
    }
}

int main() { cin >> n; generate(1); }
$lesson$, $lesson$#include <iostream>
#include <algorithm>
#include <numeric>
#include <vector>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> v(n);
    iota(v.begin(), v.end(), 1);
    do {
        for (int i = 0; i < n; ++i) cout << v[i] << (i + 1 == n ? '\n' : ' ');
    } while (next_permutation(v.begin(), v.end()));
}
$lesson$, $lesson$3
$lesson$, $lesson$permutari$lesson$),
  ($lesson$xi-grafuri-reprezentare$lesson$, $lesson$XI$lesson$, 2, $lesson$Grafuri și parcurgeri$lesson$, $lesson$Grafuri orientate și neorientate: reprezentări$lesson$, $lesson$Modelează legăturile prin matrice sau liste de adiacență.$lesson$, $lesson$<p>Nodurile pot fi orașe, iar muchiile, drumuri. Într-un graf orientat, a→b nu implică b→a. Într-un graf neorientat, matricea este simetrică și adăugăm ambele direcții în listele de adiacență.</p><p>O matrice folosește O(N²) memorie și verifică o muchie în O(1). Listele folosesc O(N+M) și permit enumerarea vecinilor în timp proporțional cu gradul. Pentru grafuri orientate distingem gradul interior și exterior.</p><p>Exemplul numără gradul fiecărui nod într-un graf neorientat simplu de cel mult 100 de noduri. Fără această condiție, matricea de biți ar pierde muchiile paralele. O buclă contribuie cu 2 la gradul unui nod neorientat.</p><h3>Pseudocod</h3><pre><code>pentru fiecare muchie (a,b)
    vecin[a,b] ← adevărat; vecin[b,a] ← adevărat
pentru fiecare nod i
    scrie numărul vecinilor lui i</code></pre>$lesson$, $lesson$n, m = map(int, input().split())
adjacent = [[] for _ in range(n + 1)]
for _ in range(m):
    a, b = map(int, input().split())
    adjacent[a].append(b)
    adjacent[b].append(a)
print(*(len(row) for row in adjacent[1:]))
$lesson$, $lesson$#include <iostream>
using namespace std;

bool adjacent[101][101];
int main() {
    int n, m, a, b;
    cin >> n >> m;
    while (m--) { cin >> a >> b; adjacent[a][b] = adjacent[b][a] = true; }
    for (int i = 1; i <= n; ++i) {
        int count = 0;
        for (int j = 1; j <= n; ++j) count += adjacent[i][j];
        cout << count << (i == n ? '\n' : ' ');
    }
}
$lesson$, $lesson$#include <iostream>
#include <vector>
using namespace std;

int main() {
    int n, m, a, b;
    cin >> n >> m;
    vector<vector<int>> edges(n + 1);
    while (m--) { cin >> a >> b; edges[a].push_back(b); edges[b].push_back(a); }
    for (int i = 1; i <= n; ++i) cout << edges[i].size() << (i == n ? '\n' : ' ');
}
$lesson$, $lesson$4 3
1 2
1 3
3 4
$lesson$, $lesson$$lesson$),
  ($lesson$xi-grafuri-bfs-dfs-conexitate$lesson$, $lesson$XI$lesson$, 2, $lesson$Grafuri și parcurgeri$lesson$, $lesson$BFS, DFS și conexitate$lesson$, $lesson$Alege parcurgerea potrivită pentru distanțe, explorare sau componente.$lesson$, $lesson$<p>BFS folosește o coadă și explorează pe straturi. Prima descoperire dă distanța minimă într-un graf fără ponderi. DFS intră cât mai adânc cu o stivă de apeluri și revine când termină vecinii. Marchează nodul când îl descoperi, ca să eviți vizitele repetate.</p><p>Într-un graf neorientat, fiecare DFS pornit dintr-un nod nemarcat găsește o nouă componentă conexă. Într-un graf orientat, o componentă tare conexă cere drumuri în ambele sensuri. Kosaraju folosește ordinea inversă a finalizării primului DFS și un DFS pe graful transpus.</p><p>Cu liste, BFS și DFS costă O(N+M). Varianta școlară de mai jos folosește o matrice pentru N ≤ 100 și costă O(N²). Exemplul afișează numai nodurile accesibile din sursă, în BFS și apoi DFS, cu vecinii parcurși crescător.</p><h3>Pseudocod</h3><pre><code>marchează sursa și pune-o în coadă
cât timp coada nu este goală
    scoate primul nod și adaugă vecinii nemarcați
pentru DFS
    vizitează nodul și apelează recursiv DFS pentru fiecare vecin nemarcat</code></pre>$lesson$, $lesson$from collections import deque

n, m, start = map(int, input().split())
adj = [[] for _ in range(n + 1)]
for _ in range(m):
    a, b = map(int, input().split())
    adj[a].append(b)
    adj[b].append(a)
for neighbors in adj:
    neighbors.sort()
seen = {start}
queue = deque([start])
order = []
while queue:
    node = queue.popleft()
    order.append(node)
    for v in adj[node]:
        if v not in seen:
            seen.add(v)
            queue.append(v)
print(*order)

seen.clear()
order.clear()
def dfs(u):
    seen.add(u)
    order.append(u)
    for v in adj[u]:
        if v not in seen:
            dfs(v)
dfs(start)
print(*order)
$lesson$, $lesson$#include <iostream>
using namespace std;

int n, q[101];
bool adj[101][101], seen[101];

void dfs(int u) {
    seen[u] = true;
    cout << u << ' ';
    for (int v = 1; v <= n; ++v) if (adj[u][v] && !seen[v]) dfs(v);
}

int main() {
    int m, s, a, b, st = 0, dr = 0;
    cin >> n >> m >> s;
    while (m--) { cin >> a >> b; adj[a][b] = adj[b][a] = true; }
    seen[s] = true; q[dr++] = s;
    while (st < dr) {
        int u = q[st++];
        cout << u << ' ';
        for (int v = 1; v <= n; ++v)
            if (adj[u][v] && !seen[v]) { seen[v] = true; q[dr++] = v; }
    }
    cout << '\n';
    for (int i = 1; i <= n; ++i) seen[i] = false;
    dfs(s); cout << '\n';
}
$lesson$, $lesson$$lesson$, $lesson$6 5 1
1 3
1 2
2 5
3 4
5 6
$lesson$, $lesson$bfs,dfs$lesson$),
  ($lesson$xi-grafuri-ponderate-dijkstra-prim$lesson$, $lesson$XI$lesson$, 3, $lesson$Grafuri ponderate$lesson$, $lesson$Dijkstra, Prim, Kruskal și Roy–Floyd$lesson$, $lesson$Distinge drumul minim de arborele de acoperire minim.$lesson$, $lesson$<p>Dijkstra fixează cel mai apropiat nod și relaxează arcele lui. Funcționează cu ponderi nenegative și pornește dintr-o singură sursă. Un heap reduce costul pentru grafuri rare. În exemplul de mai jos, nodurile inaccesibile au răspuns −1.</p><p>Prim adaugă cea mai ieftină muchie dintre arborele curent și exterior. Kruskal sortează muchiile și folosește mulțimi disjuncte pentru a evita ciclurile. Ambele caută un arbore parțial minim, adică o sumă mică a muchiilor arborelui, nu distanțe minime dintr-o sursă.</p><p>Roy–Floyd calculează toate distanțele în O(N³) timp și O(N²) memorie. Pentru fiecare intermediar k, actualizăm d[i,j] cu minimul dintre d[i,j] și d[i,k]+d[k,j], doar dacă cele două segmente există. Bucla k trebuie să fie exterioară.</p><p><strong>Atenție:</strong> zero este o pondere validă. Folosește o santinelă separată pentru muchie absentă și păstrează minimul pentru arce paralele. Programul școlar folosește matrice pentru N ≤ 100 și timp O(N²).</p><h3>Pseudocod</h3><pre><code>d[sursă] ← 0; celelalte distanțe ← ∞
repetă cât există un nod nefixat cu distanță finită
    fixează nodul u cu d[u] minim
    pentru fiecare arc (u,v,c) setează d[v] ← min(d[v], d[u]+c)</code></pre>$lesson$, $lesson$from heapq import heappop, heappush

n, m = map(int, input().split())
adj = [[] for _ in range(n + 1)]
for _ in range(m):
    a, b, w = map(int, input().split())
    adj[a].append((b, w))
distance = [float("inf")] * (n + 1)
distance[1] = 0
heap = [(0, 1)]
while heap:
    length, u = heappop(heap)
    if length != distance[u]:
        continue
    for v, w in adj[u]:
        candidate = length + w
        if candidate < distance[v]:
            distance[v] = candidate
            heappush(heap, (candidate, v))
print(*(x if x != float("inf") else -1 for x in distance[1:]))
$lesson$, $lesson$#include <iostream>
using namespace std;

const long long inf = 1LL << 60;
long long weight[101][101], dist[101];
bool used[101];

int main() {
    int n, m, a, b, w;
    cin >> n >> m;
    for (int i = 1; i <= n; ++i) {
        dist[i] = inf;
        for (int j = 1; j <= n; ++j) weight[i][j] = inf;
    }
    while (m--) { cin >> a >> b >> w; if (w < weight[a][b]) weight[a][b] = w; }
    dist[1] = 0;
    for (int step = 1; step <= n; ++step) {
        int u = 0;
        for (int i = 1; i <= n; ++i) if (!used[i] && (!u || dist[i] < dist[u])) u = i;
        if (!u || dist[u] == inf) break;
        used[u] = true;
        for (int v = 1; v <= n; ++v)
            if (weight[u][v] != inf && dist[u] + weight[u][v] < dist[v]) dist[v] = dist[u] + weight[u][v];
    }
    for (int i = 1; i <= n; ++i) cout << (dist[i] == inf ? -1 : dist[i]) << (i == n ? '\n' : ' ');
}
$lesson$, $lesson$#include <iostream>
#include <functional>
#include <queue>
#include <utility>
#include <vector>
using namespace std;

int main() {
    int n, m, a, b, w;
    cin >> n >> m;
    vector<vector<pair<int, int>>> adj(n + 1);
    while (m--) { cin >> a >> b >> w; adj[a].emplace_back(b, w); }
    const long long inf = 1LL << 60;
    vector<long long> dist(n + 1, inf);
    using Entry = pair<long long, int>;
    priority_queue<Entry, vector<Entry>, greater<Entry>> heap;
    dist[1] = 0; heap.emplace(0, 1);
    while (!heap.empty()) {
        auto [length, u] = heap.top(); heap.pop();
        if (length != dist[u]) continue;
        for (auto [v, cost] : adj[u]) if (length + cost < dist[v]) {
            dist[v] = length + cost; heap.emplace(dist[v], v);
        }
    }
    for (int i = 1; i <= n; ++i) cout << (dist[i] == inf ? -1 : dist[i]) << (i == n ? '\n' : ' ');
}
$lesson$, $lesson$5 5
1 2 0
1 3 8
2 3 1
3 4 2
1 2 8
$lesson$, $lesson$dijkstra,apm$lesson$),
  ($lesson$xi-arbori-binari-bst$lesson$, $lesson$XI$lesson$, 4, $lesson$Arbori$lesson$, $lesson$Arbori cu rădăcină și arbori binari de căutare$lesson$, $lesson$Înțelege ordinea vizitării și proprietatea BST.$lesson$, $lesson$<p>Un arbore cu rădăcină organizează nodurile ierarhic, ca folderele. Un arbore binar are cel mult doi fii pentru fiecare nod. Preordinea vizitează rădăcina înaintea fiilor, inordinea între cei doi fii, iar postordinea după amândoi.</p><p>Într-un BST, toate cheile din stânga sunt mai mici, iar cele din dreapta mai mari. Inordinea produce cheile sortate. Căutarea și inserarea costă O(H), unde H este înălțimea. Un arbore degenerat poate avea H=N chiar dacă pe unul echilibrat H=O(log N).</p><p>Exemplul ignoră duplicatele și afișează preordine, inordine și postordine. Tablourile statice acceptă cel mult 100 de chei. Nu confunda BST-ul, ordonat după chei, cu arborele de intervale, construit după pozițiile dintr-un vector.</p><h3>Pseudocod</h3><pre><code>inserează(nod, x)
    dacă nodul lipsește atunci creează-l
    dacă x &lt; cheia nodului atunci inserează în stânga
    dacă x &gt; cheia nodului atunci inserează în dreapta</code></pre>$lesson$, $lesson$def insert(node, value):
    if node is None:
        return [value, None, None]
    if value < node[0]:
        node[1] = insert(node[1], value)
    if value > node[0]:
        node[2] = insert(node[2], value)
    return node

def walk(node, order):
    if node is None:
        return
    value, left, right = node
    if order == 0:
        yield value
    yield from walk(left, order)
    if order == 1:
        yield value
    yield from walk(right, order)
    if order == 2:
        yield value

n = int(input())
root = None
for value in list(map(int, input().split()))[:n]:
    root = insert(root, value)
for order in range(3):
    print(*walk(root, order))
$lesson$, $lesson$#include <iostream>
using namespace std;

int value[101], leftNode[101], rightNode[101], count;

void insert(int& id, int x) {
    if (!id) { id = ++count; value[id] = x; return; }
    if (x < value[id]) insert(leftNode[id], x);
    if (x > value[id]) insert(rightNode[id], x);
}

void walk(int id, int order) {
    if (!id) return;
    if (order == 0) cout << value[id] << ' ';
    walk(leftNode[id], order);
    if (order == 1) cout << value[id] << ' ';
    walk(rightNode[id], order);
    if (order == 2) cout << value[id] << ' ';
}

int main() {
    int n, x, root = 0;
    cin >> n;
    while (n--) { cin >> x; insert(root, x); }
    for (int k = 0; k < 3; ++k) { walk(root, k); cout << '\n'; }
}
$lesson$, $lesson$$lesson$, $lesson$7
5 3 7 2 4 6 8
$lesson$, $lesson$arbint$lesson$),
  ($lesson$xi-oop-clase-mostenire$lesson$, $lesson$XI$lesson$, 5, $lesson$Paradigme de programare$lesson$, $lesson$Clase, încapsulare și moștenire$lesson$, $lesson$Modelează obiecte cu stare și comportament și compară paradigmele.$lesson$, $lesson$<p>O clasă definește starea și operațiile obiectelor sale. Încapsularea păstrează datele interne în spatele unei interfețe. Moștenirea modelează o relație „este un”, iar polimorfismul permite apelarea aceleiași operații cu implementări diferite.</p><p>Un bilet are un preț de bază. Biletul de elev este un bilet care redefinește prețul redus. Fiecare apel din exemplu costă O(1). În C++ declarăm metoda de bază <code>virtual</code> și folosim <code>override</code> în clasa derivată.</p><p>Stilul procedural organizează calculul în funcții și pași, cel orientat pe obiecte grupează stare și operații, iar cel funcțional preferă transformări fără efecte laterale. <strong>Atenție:</strong> folosește compoziția pentru o relație „are un” și verifică dacă tipul derivat poate înlocui tipul de bază.</p><h3>Pseudocod</h3><pre><code>clasă Bilet: metodă preț() → preț de bază
clasă BiletElev extinde Bilet
    preț() → prețul de bază div 2
citește prețul și afișează prețul biletului de elev</code></pre>$lesson$, $lesson$class Ticket:
    def __init__(self, base):
        self._base = base

    def price(self):
        return self._base


class StudentTicket(Ticket):
    def price(self):
        return super().price() // 2


ticket = StudentTicket(int(input()))
print(ticket.price())
$lesson$, $lesson$#include <iostream>
using namespace std;

class Ticket {
    int base;
public:
    explicit Ticket(int price) : base(price) {}
    virtual int price() const { return base; }
    virtual ~Ticket() = default;
};

class StudentTicket : public Ticket {
public:
    explicit StudentTicket(int price) : Ticket(price) {}
    int price() const override { return Ticket::price() / 2; }
};

int main() {
    int base;
    cin >> base;
    StudentTicket reduced(base);
    const Ticket& ticket = reduced;
    cout << ticket.price() << '\n';
}
$lesson$, $lesson$$lesson$, $lesson$30
$lesson$, $lesson$$lesson$)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO lessons
  (slug,grade,unit_order,unit_title,title,summary,content_html,python_code,sql_schema,sql_code)
VALUES
  ($lesson$xii-model-erd-relational$lesson$, 'XII', 1, $lesson$Baze de date$lesson$, $lesson$Modelul entitate–relație și modelul relațional$lesson$, $lesson$Proiectează un catalog de bibliotecă folosind entități, cardinalități și chei.$lesson$, $lesson$<p>O entitate reprezintă un tip de obiect, precum elev sau carte. Un atribut obligatoriu, precum titlul, devine de obicei <code>NOT NULL</code>. Un atribut opțional, precum data restituirii, poate fi <code>NULL</code>. Un atribut volatil, precum numărul de împrumuturi active, se poate calcula la cerere.</p><p>Un identificator natural provine din domeniu, de exemplu un cod unic de inventar. Un identificator artificial este generat pentru aplicație. Cheia primară poate avea o singură coloană sau o combinație, de pildă (id_comandă, id_produs). Cheia străină impune existența rândului referit.</p><ul><li><strong>1:1</strong> se modelează cu o cheie externă unică, cum ar fi o fișă unică per elev.</li><li><strong>1:M</strong> păstrează cheia externă pe partea cu multe înregistrări, cum ar fi elevul în tabela de împrumuturi.</li><li><strong>M:M</strong> se descompune într-o tabelă de intersecție cu două chei externe. <code>Imprumuturi</code> unește elevii și cărțile și reține data. Cheia artificială permite repetarea aceluiași împrumut în zile diferite.</li><li>O relație recursivă folosește o cheie către aceeași tabelă, de exemplu <code>id_parinte</code> într-o ierarhie de categorii. Cheia externă nu previne singură ciclurile.</li></ul><p><strong>De verificat:</strong> adaugă un împrumut pentru un elev inexistent în laborator și observă eroarea de integritate. Interogarea de mai jos listează cărțile împrumutate, împreună cu elevii.</p>$lesson$, $lesson$import sqlite3

with sqlite3.connect(":memory:") as db:
    db.execute("PRAGMA foreign_keys = ON")
    db.executescript("""
      CREATE TABLE Carti(id INTEGER PRIMARY KEY, titlu TEXT NOT NULL);
      CREATE TABLE Elevi(id INTEGER PRIMARY KEY, nume TEXT NOT NULL);
      CREATE TABLE Imprumuturi(id INTEGER PRIMARY KEY,
          elev_id INTEGER NOT NULL REFERENCES Elevi(id),
          carte_id INTEGER NOT NULL REFERENCES Carti(id),
          data TEXT NOT NULL);
      INSERT INTO Carti VALUES (1, 'Baltagul'), (2, 'Amintiri din copilarie');
      INSERT INTO Elevi VALUES (1, 'Ana'), (2, 'Mihai');
      INSERT INTO Imprumuturi VALUES (1, 1, 1, '2026-10-12'), (2, 2, 2, '2026-10-13');
    """)
    for row in db.execute("""
        SELECT e.nume, c.titlu
        FROM Imprumuturi AS i JOIN Elevi AS e ON i.elev_id = e.id
        JOIN Carti AS c ON i.carte_id = c.id ORDER BY i.id
    """):
        print(*row, sep=" | ")
db.close()
$lesson$, $lesson$CREATE TABLE Carti(id INTEGER PRIMARY KEY, titlu TEXT NOT NULL);
CREATE TABLE Elevi(id INTEGER PRIMARY KEY, nume TEXT NOT NULL);
CREATE TABLE Imprumuturi(
    id INTEGER PRIMARY KEY,
    elev_id INTEGER NOT NULL REFERENCES Elevi(id),
    carte_id INTEGER NOT NULL REFERENCES Carti(id),
    data_imprumut TEXT NOT NULL,
    data_restituire TEXT
);
INSERT INTO Carti VALUES (1, 'Baltagul'), (2, 'Amintiri din copilarie');
INSERT INTO Elevi VALUES (1, 'Ana'), (2, 'Mihai');
INSERT INTO Imprumuturi VALUES
    (1, 1, 1, '2026-10-12', NULL),
    (2, 2, 2, '2026-10-13', '2026-10-20');
$lesson$, $lesson$SELECT e.nume AS elev, c.titlu, i.data_imprumut, i.data_restituire
FROM Imprumuturi AS i
JOIN Elevi AS e ON e.id = i.elev_id
JOIN Carti AS c ON c.id = i.carte_id
ORDER BY i.id;
$lesson$),
  ($lesson$xii-normalizare-fn1-fn2-fn3$lesson$, 'XII', 2, $lesson$Baze de date$lesson$, $lesson$Normalizarea bazelor de date: FN1, FN2 și FN3$lesson$, $lesson$Descompune comenzile în clienți, produse și linii de comandă.$lesson$, $lesson$<p>Un tabel cu toate comenzile, clienții și produsele repetă nume și adrese. Redundanța produce anomalii: nu poți adăuga un produs fără comandă, poți actualiza doar unele copii ale adresei sau poți pierde clientul dacă îi ștergi ultima comandă.</p><ol><li><strong>FN1:</strong> fiecare coloană are o valoare atomică pentru rândul curent. Mai multe produse se reprezintă prin linii separate, fără liste într-o singură celulă.</li><li><strong>FN2:</strong> atributele necheie depind de întreaga cheie candidat, fără dependențe de o parte a unei chei compuse. Într-o linie (comandă, produs), cantitatea depinde de pereche, dar denumirea produsului depinde doar de produs. Aceasta merge în <code>Produse</code>.</li><li><strong>FN3:</strong> evită dependențele tranzitive ale atributelor necheie. Numele clientului depinde de <code>client_id</code>, nu direct de cheia comenzii, deci îl păstrăm în <code>Clienti</code>.</li></ol><p>Reconstruim un raport prin <code>JOIN</code> pe chei. Dacă prețul de la vânzare trebuie păstrat ca istoric, adaugă-l liniei de comandă, distinct de prețul curent al catalogului.</p>$lesson$, $lesson$import sqlite3

connection = sqlite3.connect(":memory:")
try:
    connection.executescript("""
        PRAGMA foreign_keys=ON;
        CREATE TABLE Clienti(id INTEGER PRIMARY KEY, nume TEXT NOT NULL);
        CREATE TABLE Comenzi(id INTEGER PRIMARY KEY, client_id INTEGER REFERENCES Clienti(id));
        INSERT INTO Clienti VALUES (1, 'Ana'), (2, 'Paul');
        INSERT INTO Comenzi VALUES (101, 1), (102, 2), (103, 1);
    """)
    report = """
        SELECT c.nume, COUNT(o.id)
        FROM Clienti c LEFT JOIN Comenzi o ON o.client_id=c.id
        GROUP BY c.id, c.nume ORDER BY c.id
    """
    for name, count in connection.execute(report):
        print(name, count)
finally:
    connection.close()
$lesson$, $lesson$CREATE TABLE Clienti(id INTEGER PRIMARY KEY, nume TEXT NOT NULL);
CREATE TABLE Produse(id INTEGER PRIMARY KEY, nume TEXT NOT NULL, pret INTEGER NOT NULL);
CREATE TABLE Comenzi(id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES Clienti(id));
CREATE TABLE Linii(
    comanda_id INTEGER REFERENCES Comenzi(id),
    produs_id INTEGER REFERENCES Produse(id),
    cantitate INTEGER NOT NULL CHECK(cantitate > 0),
    PRIMARY KEY(comanda_id, produs_id)
);
INSERT INTO Clienti VALUES (1, 'Ana'), (2, 'Paul');
INSERT INTO Produse VALUES (1, 'Caiet', 8), (2, 'Pix', 5);
INSERT INTO Comenzi VALUES (101, 1), (102, 2);
INSERT INTO Linii VALUES (101, 1, 2), (101, 2, 1), (102, 2, 3);
$lesson$, $lesson$SELECT o.id AS comanda, c.nume AS client, p.nume AS produs,
       l.cantitate, l.cantitate * p.pret AS subtotal
FROM Comenzi AS o
JOIN Clienti AS c ON c.id = o.client_id
JOIN Linii AS l ON l.comanda_id = o.id
JOIN Produse AS p ON p.id = l.produs_id
ORDER BY o.id, p.id;
$lesson$),
  ($lesson$xii-sql-interogari-ddl-dml$lesson$, 'XII', 3, $lesson$Baze de date$lesson$, $lesson$SQL: DDL, DML, agregări și JOIN$lesson$, $lesson$Creează și modifică tabele, apoi calculează statistici pe clase.$lesson$, $lesson$<p><strong>DDL</strong> definește structura: <code>CREATE TABLE</code>, <code>ALTER TABLE</code>, <code>DROP TABLE</code>. <strong>DML</strong> modifică rândurile: <code>INSERT</code>, <code>UPDATE</code>, <code>DELETE</code>. Un <code>UPDATE</code> fără <code>WHERE</code> se aplică tuturor rândurilor.</p><p><code>SELECT</code> alege coloanele, <code>WHERE</code> filtrează rânduri și <code>ORDER BY</code> stabilește ordinea. Funcțiile scalare, ca <code>UPPER</code> sau <code>ROUND</code>, produc câte o valoare pe rând. <code>COUNT</code>, <code>SUM</code>, <code>AVG</code>, <code>MIN</code> și <code>MAX</code> sintetizează grupuri. <code>GROUP BY</code> formează grupurile, iar <code>HAVING</code> filtrează după agregare.</p><p><code>INNER JOIN</code> returnează potrivirile. <code>LEFT JOIN</code> păstrează și clasele fără note, cu valori <code>NULL</code> pe partea dreaptă. Pentru lipsa unei valori folosește <code>IS NULL</code>. <code>COUNT(n.valoare)</code> ignoră NULL, spre deosebire de <code>COUNT(*)</code>. <code>COALESCE</code> înlocuiește NULL dacă raportul are nevoie de o valoare implicită.</p><p>Scriptul demonstrativ face modificări în baza temporară și încheie cu un raport pe clase. Pentru o interogare simplă, încearcă <code>SELECT nume FROM Elevi WHERE clasa_id = 1 ORDER BY nume;</code>.</p>$lesson$, $lesson$import sqlite3

connection = sqlite3.connect(":memory:")
try:
    connection.executescript("""
        CREATE TABLE Note(elev TEXT NOT NULL, valoare INTEGER);
        INSERT INTO Note VALUES ('Ana', 10), ('Ana', 8), ('Mara', NULL);
    """)
    report = """
        SELECT elev, COUNT(valoare), ROUND(AVG(valoare), 2)
        FROM Note GROUP BY elev ORDER BY elev
    """
    for student, count, average in connection.execute(report):
        print(student, count, average)
finally:
    connection.close()
$lesson$, $lesson$CREATE TABLE Clase(id INTEGER PRIMARY KEY, nume TEXT NOT NULL);
CREATE TABLE Elevi(id INTEGER PRIMARY KEY, nume TEXT NOT NULL,
                  clasa_id INTEGER NOT NULL REFERENCES Clase(id));
CREATE TABLE Note(id INTEGER PRIMARY KEY, elev_id INTEGER NOT NULL REFERENCES Elevi(id),
                  valoare INTEGER CHECK(valoare BETWEEN 1 AND 10));
INSERT INTO Clase VALUES (1, 'XII A'), (2, 'XII B'), (3, 'XII C');
INSERT INTO Elevi VALUES (1, 'Ana', 1), (2, 'Vlad', 1), (3, 'Mara', 2);
INSERT INTO Note VALUES (1, 1, 10), (2, 1, 8), (3, 2, 7), (4, 3, 9);
$lesson$, $lesson$CREATE TABLE Demo(id INTEGER PRIMARY KEY);
ALTER TABLE Demo ADD COLUMN text TEXT;
INSERT INTO Demo VALUES (1, 'probă');
UPDATE Demo SET text = 'modificat' WHERE id = 1;
DELETE FROM Demo WHERE id = 1;
DROP TABLE Demo;

SELECT UPPER(c.nume) AS clasa, COUNT(n.valoare) AS numar_note,
       COALESCE(SUM(n.valoare), 0) AS suma,
       ROUND(AVG(n.valoare), 2) AS media,
       MIN(n.valoare) AS minima, MAX(n.valoare) AS maxima
FROM Clase AS c
LEFT JOIN Elevi AS e ON e.clasa_id = c.id
LEFT JOIN Note AS n ON n.elev_id = e.id
GROUP BY c.id, c.nume
HAVING COUNT(n.valoare) <> 1
ORDER BY c.nume;
$lesson$),
  ($lesson$xii-python-baze-de-date$lesson$, 'XII', 4, $lesson$Baze de date$lesson$, $lesson$Python și baze de date: conexiuni, cursoare, tranzacții$lesson$, $lesson$Implementează CRUD cu SQLite și parametri de interogare.$lesson$, $lesson$<p>O conexiune gestionează baza și tranzacțiile. Un cursor execută o comandă și păstrează rezultatul. Folosești <code>execute()</code> pentru o comandă, <code>executemany()</code> pentru mai multe seturi de parametri, <code>fetchone()</code> pentru primul rezultat și <code>fetchall()</code> pentru restul.</p><p><strong>Tranzacții:</strong> <code>commit()</code> confirmă modificările. La eroare, <code>rollback()</code> anulează operațiile din tranzacția curentă. Folosește <code>try/except/finally</code> și închide conexiunea explicit. Marcajele <code>?</code> separă valorile de SQL, fără concatenare de intrări.</p><p><code>sqlite3</code> comunică direct cu o bază locală sau în memorie, iar <code>mysql.connector</code> se conectează la un server MySQL și folosește propriile reguli de conectare și parametrizare. Exemplul rulează complet în browser, într-o bază SQLite temporară.</p>$lesson$, $lesson$import sqlite3

connection = sqlite3.connect(":memory:")
cursor = connection.cursor()
try:
    cursor.execute("CREATE TABLE elevi(id INTEGER PRIMARY KEY, nume TEXT, nota INTEGER)")
    cursor.executemany("INSERT INTO elevi VALUES (?, ?, ?)",
                       [(1, "Ana", 8), (2, "Mihai", 7), (3, "Mara", 10)])
    connection.commit()
    cursor.execute("UPDATE elevi SET nota = ? WHERE id = ?", (9, 1))
    cursor.execute("DELETE FROM elevi WHERE id = ?", (2,))
    connection.commit()
    cursor.execute("SELECT nume, nota FROM elevi ORDER BY id")
    print("Primul rezultat:", cursor.fetchone())
    print("Restul:", cursor.fetchall())
    try:
        cursor.execute("INSERT INTO elevi VALUES (?, ?, ?)", (1, "Duplicat", 5))
        connection.commit()
    except sqlite3.IntegrityError:
        connection.rollback()
        print("Duplicat respins. Tranzacția a fost anulată.")
except sqlite3.Error as error:
    connection.rollback()
    print("Eroare SQLite:", error)
finally:
    cursor.close()
    connection.close()
$lesson$, $lesson$CREATE TABLE Elevi(id INTEGER PRIMARY KEY, nume TEXT NOT NULL, nota INTEGER);
INSERT INTO Elevi VALUES (1, 'Ana', 8), (2, 'Mihai', 7), (3, 'Mara', 10);
$lesson$, $lesson$BEGIN;
UPDATE Elevi SET nota = 9 WHERE id = 1;
DELETE FROM Elevi WHERE id = 2;
COMMIT;
SELECT nume, nota FROM Elevi ORDER BY id;
$lesson$),
  ($lesson$xii-ml-date-preprocesare$lesson$, 'XII', 5, $lesson$Învățare automată$lesson$, $lesson$Date, preprocesare și normalizare pentru ML$lesson$, $lesson$Curăță și transformă datele fără a folosi informații din test.$lesson$, $lesson$<p>Într-un set de date, o observație ocupă un rând. Caracteristicile sunt intrările modelului, iar eticheta este răspunsul cunoscut folosit la antrenarea supervizată. Valorile pot fi numerice sau categorice. Un set separat de test estimează comportamentul pe date nevăzute.</p><p>Mai întâi separăm antrenarea de test. Alegem reguli pentru lipsuri, de exemplu mediana valorilor de antrenare pentru numere sau categoria „necunoscut” pentru texte. Folosim aceleași reguli la test. Min-Max aplică (x−min)/(max−min). Standardizarea aplică (x−medie)/abatere standard. O coloană constantă trebuie tratată separat pentru a evita împărțirea la zero.</p><p>Codificarea one-hot adaugă câte o coloană 0/1 pentru categorii și evită o ordine numerică artificială. Nu introduce în model informații cunoscute abia după rezultatul prezis. Exemplul calculează mediana și limitele din antrenare, apoi transformă și o valoare de test.</p>$lesson$, $lesson$from statistics import median

train = [20, None, 30, 40]
test = [None, 55]
fill = median(value for value in train if value is not None)
clean = [fill if value is None else value for value in train]
low, high = min(clean), max(clean)

def transform(values):
    clean_values = [fill if value is None else value for value in values]
    return [round((value - low) / (high - low), 3) if high != low else 0
            for value in clean_values]

print("Mediana de antrenare:", fill)
print("Antrenare:", transform(train))
print("Test:", transform(test))
$lesson$, $lesson$$lesson$, $lesson$$lesson$),
  ($lesson$xii-ml-algoritmi-kmeans-regresie-knn$lesson$, 'XII', 6, $lesson$Învățare automată$lesson$, $lesson$K-means, regresie liniară și KNN$lesson$, $lesson$Compară gruparea fără etichete, estimarea numerică și clasificarea.$lesson$, $lesson$<p><strong>K-means</strong> este nesupervizat. Alegem K centroizi, atribuim fiecare punct celui mai apropiat centroid și recalculăm centroizii ca medii ale grupurilor. Repetăm până la stabilizare sau o limită de iterații. Rezultatul depinde de inițializare și scalare. Silhouette compară cât de apropiat este un punct de grupul său față de cel mai apropiat grup alternativ.</p><p><strong>Regresia liniară</strong> estimează o valoare numerică, aici y ≈ ax+b. Panta este raportul dintre suma produselor centrate și suma pătratelor abaterilor lui x, iar b trece dreapta prin mediile datelor. <strong>MAE</strong> mediază erorile absolute, iar <strong>MSE</strong> mediază pătratele lor și penalizează puternic erorile mari.</p><p><strong>KNN</strong> clasifică după votul celor mai apropiați K vecini etichetați. Acuratețea măsoară proporția predicțiilor corecte, dar poate ascunde performanța slabă la o clasă rară. Exemplul ordonează distanțele pe o singură caracteristică și folosește K=3. Pentru mai multe caracteristici, scalarea contează.</p>$lesson$, $lesson$from collections import Counter

pairs = [(1, 2), (2, 3), (3, 5), (4, 6)]
x_bar = sum(x for x, _ in pairs) / len(pairs)
y_bar = sum(y for _, y in pairs) / len(pairs)
numerator = sum((x - x_bar) * (y - y_bar) for x, y in pairs)
denominator = sum((x - x_bar) ** 2 for x, _ in pairs)
slope = numerator / denominator if denominator else 0
intercept = y_bar - slope * x_bar
print(f"Medii: x={x_bar:.2f}, y={y_bar:.2f}")
print(f"Panta: {slope:.2f}; intercept: {intercept:.2f}")
print(f"Predicție la x=5: {slope * 5 + intercept:.2f}")

training = [(1, "A"), (2, "A"), (5, "B"), (6, "B")]
point, k = 4, 3
closest = sorted(training, key=lambda row: abs(row[0] - point))[:k]
votes = Counter(label for _, label in closest)
print("Vecinii:", closest)
print("Voturi:", dict(votes))
print("Clasa KNN:", votes.most_common(1)[0][0])
$lesson$, $lesson$$lesson$, $lesson$$lesson$),
  ($lesson$xii-ml-biblioteci-python$lesson$, 'XII', 7, $lesson$Învățare automată$lesson$, $lesson$Pandas, Matplotlib și Scikit-learn$lesson$, $lesson$Analizează note, interpretează grafice și evaluează un model.$lesson$, $lesson$<p><strong>Pandas:</strong> un <code>DataFrame</code> este un tabel, iar o <code>Series</code> este o coloană etichetată. <code>describe()</code> arată număr de observații, medie, abatere standard, minime, maxime și quartile pentru valori numerice.</p><pre><code>import pandas as pd
df = pd.DataFrame({"ore": [1, 2, 3, 4], "nota": [5, 6, 8, 9]})
note = df["nota"]
print(note.describe())</code></pre><p><strong>Matplotlib:</strong> folosește linie pentru evoluție, bare pentru categorii, histogramă pentru frecvențe pe intervale, box-plot pentru quartile și valori extreme și scatter pentru relația dintre două variabile numerice.</p><pre><code>import matplotlib.pyplot as plt
plt.scatter(df["ore"], note)
plt.xlabel("Ore")
plt.ylabel("Notă")
plt.show()
# Alte apeluri: plt.plot(...), plt.bar(...), plt.hist(note), plt.boxplot(note)</code></pre><p><strong>Scikit-learn:</strong> separăm datele, antrenăm numai pe setul de antrenare și evaluăm predicțiile pe cel de test. Setul de mai jos este mic și servește doar ca exemplu de sintaxă.</p><pre><code>from sklearn.model_selection import train_test_split
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_squared_error
X_train, X_test, y_train, y_test = train_test_split(
    df[["ore"]], note, test_size=0.5, random_state=42)
model = LinearRegression().fit(X_train, y_train)
print(mean_squared_error(y_test, model.predict(X_test)))</code></pre><p><strong>Etică:</strong> datele nereprezentative pot dezavantaja grupuri. Verifică erorile pe grupuri, limitează datele personale colectate și documentează ce nu poate măsura modelul. Exemplul rulabil reproduce indicatorii fără bibliotecile externe.</p>$lesson$, $lesson$from statistics import mean, quantiles, stdev

notes = [5, 6, 7, 9, 10]
predictions = [6, 6, 8, 8, 9]
q1, q2, q3 = quantiles(notes, n=4, method="inclusive")
print("Număr:", len(notes), "| Medie:", round(mean(notes), 2))
print("Abatere standard:", round(stdev(notes), 2))
print("Min / Q1 / Mediană / Q3 / Max:", min(notes), q1, q2, q3, max(notes))
mse = mean((actual - predicted) ** 2
           for actual, predicted in zip(notes, predictions))
print("MSE:", mse)
$lesson$, $lesson$$lesson$, $lesson$$lesson$)
ON CONFLICT (slug) DO NOTHING;
