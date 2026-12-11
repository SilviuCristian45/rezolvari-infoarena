-- Completează numai câmpurile încă goale ale rezolvărilor existente.
WITH solutions (slug, curriculum_tag, python_code) AS (VALUES
('cmmdc','Clasa a IX-a · Algoritmi elementari',
$python$with open("cmmdc.in") as source:
    a, b = map(int, source.read().split())

while b:
    a, b = b, a % b

with open("cmmdc.out", "w") as target:
    target.write(f"{0 if a == 1 else a}\n")
$python$),
('cautbin','Clasa a X-a · Căutare binară',
$python$from bisect import bisect_left, bisect_right

with open("cautbin.in", "rb") as source:
    n = int(source.readline())
    values = list(map(int, source.readline().split()))
    m = int(source.readline())
    answers = []
    for _ in range(m):
        kind, x = map(int, source.readline().split())
        if kind == 2:
            answer = bisect_left(values, x) + 1
        else:
            answer = bisect_right(values, x)
            if kind == 0 and (answer == 0 or values[answer - 1] != x):
                answer = -1
        answers.append(str(answer))

with open("cautbin.out", "w") as target:
    target.write("\n".join(answers) + "\n")
$python$),
('ciur','Clasa a IX-a · Divizibilitate și numere prime',
$python$from math import isqrt

with open("ciur.in") as source:
    n = int(source.readline())

prime = bytearray(b"\x01") * (n + 1)
prime[:2] = b"\x00\x00"
for value in range(2, isqrt(n) + 1):
    if prime[value]:
        start = value * value
        prime[start:n + 1:value] = b"\x00" * ((n - start) // value + 1)

with open("ciur.out", "w") as target:
    target.write(f"{sum(prime)}\n")
$python$),
('bfs','Clasa a XI-a · Grafuri',
$python$from collections import deque

with open("bfs.in", "rb") as source:
    n, m, start = map(int, source.readline().split())
    adjacency = [[] for _ in range(n + 1)]
    for _ in range(m):
        a, b = map(int, source.readline().split())
        adjacency[a].append(b)

distance = [-1] * (n + 1)
distance[start] = 0
queue = deque([start])
while queue:
    node = queue.popleft()
    for neighbor in adjacency[node]:
        if distance[neighbor] == -1:
            distance[neighbor] = distance[node] + 1
            queue.append(neighbor)

with open("bfs.out", "w") as target:
    target.write(" ".join(map(str, distance[1:])) + "\n")
$python$),
('scmax','Clasa a XI-a · Programare dinamică',
$python$from bisect import bisect_left

with open("scmax.in", "rb") as source:
    n = int(source.readline())
    values = list(map(int, source.read().split()))

tails = []
ends = []
previous = [-1] * n
for index, value in enumerate(values):
    length = bisect_left(tails, value)
    if length:
        previous[index] = ends[length - 1]
    if length == len(tails):
        tails.append(value)
        ends.append(index)
    else:
        tails[length] = value
        ends[length] = index

answer = []
index = ends[-1]
while index != -1:
    answer.append(values[index])
    index = previous[index]

with open("scmax.out", "w") as target:
    target.write(f"{len(answer)}\n")
    target.write(" ".join(map(str, reversed(answer))) + "\n")
$python$)
), updated_tags AS (
  UPDATE problems AS p
  SET curriculum_tag = s.curriculum_tag
  FROM solutions AS s
  WHERE p.slug = s.slug AND COALESCE(p.curriculum_tag, '') = ''
)
UPDATE articles AS a
SET python_code = s.python_code
FROM solutions AS s JOIN problems AS p ON p.slug = s.slug
WHERE a.problem_id = p.id AND COALESCE(a.python_code, '') = '';
