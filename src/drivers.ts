export const drivers =
  "M.Vega L.Rossi A.Vidal Z.Lin T.Sato N.Wolf C.Paz M.Duarte O.Silva G.Chen D.Lago J.Kim R.Petit K.Hill S.Nova P.Ruiz B.Gray E.Costa I.Luna F.Sanz"
    .split(" ")
    .map((name, i) => ({
      name,
      s: [17, 11, 7, 13].map((n, j) => 70 + ((i * n + j * 5 + 12) % 30)),
    }));
