-- Completează doar variantele de școală care lipsesc.
WITH solutions (slug, code) AS (VALUES
('cmmdc', $cpp$#include <fstream>
using namespace std;

int main() {
    ifstream in("cmmdc.in"); ofstream out("cmmdc.out");
    long long a, b;
    in >> a >> b;
    while (b) { long long r = a % b; a = b; b = r; }
    out << (a == 1 ? 0 : a) << '\n';
}
$cpp$),
('cautbin', $cpp$#include <fstream>
using namespace std;

int v[100005];

int main() {
    ifstream in("cautbin.in"); ofstream out("cautbin.out");
    int n, m;
    in >> n;
    for (int i = 1; i <= n; ++i) in >> v[i];
    in >> m;
    while (m--) {
        int type, x, left = 1, right = n, answer = -1;
        in >> type >> x;
        while (left <= right) {
            int mid = (left + right) / 2;
            if (type == 2) {
                if (v[mid] >= x) { answer = mid; right = mid - 1; }
                else left = mid + 1;
            } else {
                if (v[mid] <= x) { answer = mid; left = mid + 1; }
                else right = mid - 1;
            }
        }
        if (type == 0 && answer != -1 && v[answer] != x) answer = -1;
        out << answer << '\n';
    }
}
$cpp$),
('ciur', $cpp$#include <fstream>
using namespace std;

bool compus[2000001];

int main() {
    ifstream in("ciur.in"); ofstream out("ciur.out");
    int n, answer = 0;
    in >> n;
    for (int i = 2; i * i <= n; ++i)
        if (!compus[i])
            for (int j = i * i; j <= n; j += i) compus[j] = true;
    for (int i = 2; i <= n; ++i) if (!compus[i]) ++answer;
    out << answer << '\n';
}
$cpp$),
('bfs', $cpp$#include <fstream>
using namespace std;

int head[100005], to[1000005], nextEdge[1000005];
int dist[100005], queueNodes[100005];

int main() {
    ifstream in("bfs.in"); ofstream out("bfs.out");
    int n, m, start;
    in >> n >> m >> start;
    for (int e = 1, a, b; e <= m; ++e) {
        in >> a >> b;
        to[e] = b; nextEdge[e] = head[a]; head[a] = e;
    }
    for (int i = 1; i <= n; ++i) dist[i] = -1;
    int st = 0, dr = 0;
    dist[start] = 0; queueNodes[dr++] = start;
    while (st < dr) {
        int u = queueNodes[st++];
        for (int e = head[u]; e; e = nextEdge[e]) {
            int v = to[e];
            if (dist[v] != -1) continue;
            dist[v] = dist[u] + 1;
            queueNodes[dr++] = v;
        }
    }
    for (int i = 1; i <= n; ++i) out << dist[i] << (i == n ? '\n' : ' ');
}
$cpp$),
('scmax', $cpp$#include <fstream>
using namespace std;

int v[100005], tails[100005], previous[100005], answer[100005];

int main() {
    ifstream in("scmax.in"); ofstream out("scmax.out");
    int n, length = 0;
    in >> n;
    for (int i = 1; i <= n; ++i) {
        in >> v[i];
        int left = 1, right = length + 1;
        while (left < right) {
            int mid = (left + right) / 2;
            if (v[tails[mid]] < v[i]) left = mid + 1;
            else right = mid;
        }
        previous[i] = tails[left - 1];
        tails[left] = i;
        if (left > length) length = left;
    }
    int index = tails[length];
    for (int i = length; i > 0; --i) { answer[i] = v[index]; index = previous[index]; }
    out << length << '\n';
    for (int i = 1; i <= length; ++i) out << answer[i] << (i == length ? '\n' : ' ');
}
$cpp$),
('algsort', $cpp$#include <fstream>
using namespace std;

int v[500005], temp[500005];

void sortare(int st, int dr) {
    if (st >= dr) return;
    int m = (st + dr) / 2;
    sortare(st, m); sortare(m + 1, dr);
    int i = st, j = m + 1, k = st;
    while (i <= m && j <= dr) {
        if (v[i] <= v[j]) temp[k++] = v[i++];
        else temp[k++] = v[j++];
    }
    while (i <= m) temp[k++] = v[i++];
    while (j <= dr) temp[k++] = v[j++];
    for (i = st; i <= dr; ++i) v[i] = temp[i];
}

int main() {
    ifstream in("algsort.in"); ofstream out("algsort.out");
    int n;
    in >> n;
    for (int i = 1; i <= n; ++i) in >> v[i];
    sortare(1, n);
    for (int i = 1; i <= n; ++i) out << v[i] << (i == n ? '\n' : ' ');
}
$cpp$),
('permutari', $cpp$#include <fstream>
using namespace std;

int n, permutation[10];
bool used[10];
ofstream out("permutari.out");

void generate(int pos) {
    if (pos > n) {
        for (int i = 1; i <= n; ++i) out << permutation[i] << (i == n ? '\n' : ' ');
        return;
    }
    for (int x = 1; x <= n; ++x) if (!used[x]) {
        permutation[pos] = x; used[x] = true;
        generate(pos + 1);
        used[x] = false;
    }
}

int main() {
    ifstream in("permutari.in");
    in >> n;
    generate(1);
}
$cpp$),
('dfs', $cpp$#include <fstream>
using namespace std;

int head[100005], to[400005], nextEdge[400005], stackNodes[100005], edgeCount;
bool seen[100005];

void add(int a, int b) {
    ++edgeCount;
    to[edgeCount] = b; nextEdge[edgeCount] = head[a]; head[a] = edgeCount;
}

int main() {
    ifstream in("dfs.in"); ofstream out("dfs.out");
    int n, m, answer = 0;
    in >> n >> m;
    for (int a, b; m--; ) { in >> a >> b; add(a, b); add(b, a); }
    for (int start = 1; start <= n; ++start) {
        if (seen[start]) continue;
        ++answer;
        int top = 0;
        seen[start] = true; stackNodes[top++] = start;
        while (top) {
            int u = stackNodes[--top];
            for (int e = head[u]; e; e = nextEdge[e]) {
                int v = to[e];
                if (!seen[v]) { seen[v] = true; stackNodes[top++] = v; }
            }
        }
    }
    out << answer << '\n';
}
$cpp$),
('dijkstra', $cpp$#include <fstream>
using namespace std;

// O(N^2 + M), varianta didactică. Pentru testele mari folosește un heap.
int head[50005], to[250005], cost[250005], nextEdge[250005];
long long dist[50005];
bool used[50005];

int main() {
    ifstream in("dijkstra.in"); ofstream out("dijkstra.out");
    int n, m;
    in >> n >> m;
    for (int e = 1, a; e <= m; ++e) {
        in >> a >> to[e] >> cost[e]; nextEdge[e] = head[a]; head[a] = e;
    }
    const long long inf = 1LL << 60;
    for (int i = 1; i <= n; ++i) dist[i] = inf;
    dist[1] = 0;
    for (int step = 1; step <= n; ++step) {
        int u = 0;
        for (int i = 1; i <= n; ++i)
            if (!used[i] && (u == 0 || dist[i] < dist[u])) u = i;
        if (!u || dist[u] == inf) break;
        used[u] = true;
        for (int e = head[u]; e; e = nextEdge[e])
            if (dist[u] + cost[e] < dist[to[e]]) dist[to[e]] = dist[u] + cost[e];
    }
    for (int i = 2; i <= n; ++i) out << (dist[i] == inf ? 0 : dist[i]) << (i == n ? '\n' : ' ');
    if (n == 1) out << '\n';
}
$cpp$),
('deque', $cpp$#include <fstream>
using namespace std;

int positions[5000005], values[5000005];

int main() {
    ifstream in("deque.in"); ofstream out("deque.out");
    int n, k, st = 0, dr = 0;
    long long answer = 0;
    in >> n >> k;
    for (int i = 1, x; i <= n; ++i) {
        in >> x;
        while (st < dr && positions[st] <= i - k) ++st;
        while (st < dr && values[dr - 1] >= x) --dr;
        positions[dr] = i; values[dr++] = x;
        if (i >= k) answer += values[st];
    }
    out << answer << '\n';
}
$cpp$),
('rucsac', $cpp$#include <fstream>
using namespace std;

int dp[10005];

int main() {
    ifstream in("rucsac.in"); ofstream out("rucsac.out");
    int n, g;
    in >> n >> g;
    for (int w, p; n--; ) {
        in >> w >> p;
        for (int j = g; j >= w; --j) {
            int candidate = dp[j - w] + p;
            if (candidate > dp[j]) dp[j] = candidate;
        }
    }
    out << dp[g] << '\n';
}
$cpp$),
('apm', $cpp$#include <fstream>
using namespace std;

// Prim O(N^2 + M), varianta didactică. Pentru testele mari folosește Kruskal/STL.
int head[200005], to[800005], weight[800005], nextEdge[800005];
int parent[200005], cost[200005], chosen[200005], edgeCount;
bool used[200005];

void add(int a, int b, int c) {
    ++edgeCount;
    to[edgeCount] = b; weight[edgeCount] = c;
    nextEdge[edgeCount] = head[a]; head[a] = edgeCount;
}

int main() {
    ifstream in("apm.in"); ofstream out("apm.out");
    int n, m, count = 0;
    long long total = 0;
    in >> n >> m;
    for (int a, b, c; m--; ) { in >> a >> b >> c; add(a, b, c); add(b, a, c); }
    const int inf = 1000000000;
    for (int i = 1; i <= n; ++i) cost[i] = inf;
    cost[1] = 0;
    for (int step = 1; step <= n; ++step) {
        int u = 0;
        for (int i = 1; i <= n; ++i)
            if (!used[i] && (u == 0 || cost[i] < cost[u])) u = i;
        if (!u || cost[u] == inf) break;
        used[u] = true; total += cost[u];
        if (parent[u]) chosen[count++] = u;
        for (int e = head[u]; e; e = nextEdge[e]) {
            int v = to[e];
            if (!used[v] && weight[e] < cost[v]) { cost[v] = weight[e]; parent[v] = u; }
        }
    }
    out << total << '\n' << count << '\n';
    for (int i = 0; i < count; ++i) out << parent[chosen[i]] << ' ' << chosen[i] << '\n';
}
$cpp$),
('arbint', $cpp$#include <fstream>
using namespace std;

int tree[200005];

int maxim(int a, int b) { return a > b ? a : b; }

int main() {
    ifstream in("arbint.in"); ofstream out("arbint.out");
    int n, m;
    in >> n >> m;
    for (int i = n; i < 2 * n; ++i) in >> tree[i];
    for (int i = n - 1; i > 0; --i) tree[i] = maxim(tree[2 * i], tree[2 * i + 1]);
    while (m--) {
        int type, a, b;
        in >> type >> a >> b;
        if (type == 1) {
            int p = a - 1 + n;
            tree[p] = b;
            for (p /= 2; p; p /= 2) tree[p] = maxim(tree[2 * p], tree[2 * p + 1]);
        } else {
            int left = a - 1 + n, right = b + n, answer = 0;
            while (left < right) {
                if (left % 2) answer = maxim(answer, tree[left++]);
                if (right % 2) answer = maxim(answer, tree[--right]);
                left /= 2; right /= 2;
            }
            out << answer << '\n';
        }
    }
}
$cpp$)
)
UPDATE articles AS a
SET cpp_school_code=s.code
FROM solutions AS s JOIN problems AS p ON p.slug=s.slug
WHERE a.problem_id=p.id AND COALESCE(a.cpp_school_code,'')='';
