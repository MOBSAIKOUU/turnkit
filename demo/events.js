const variants = (moves, suffixes = ["", "'"]) =>
  suffixes.flatMap((s) => [...moves].map((m) => m + s))
const cubeKeys = variants("RULDFB", ["", "'", "2"])
const sune = ["Sune", "R U R' U R U2 R'", true]
const cubes = Array.from({ length: 6 }, (_, i) => {
  const n = i + 2
  const wide = n >= 6 ? "3Rw" : "Rw"
  const cases =
    n === 3
      ? [
          sune,
          ["Anti-Sune", "R U2 R' U' R U' R'", true],
          ["T permutation", "R U R' U' R' F R2 U' R' U' R U R' F'", true],
          ["Checkerboard", "M2 E2 S2"],
        ]
      : n === 2
        ? [["Corner turns", "R U R' U'", true], sune]
        : [
            ["Wide turns", wide + " U2 " + wide + "' F2 Uw R2 Uw'", true],
            ["Two layers", "Rw U Rw' U'"],
            sune,
          ]
  return [
    String(n).repeat(3),
    {
      name: n + "×" + n + " Cube",
      cases,
      keys:
        n < 4
          ? cubeKeys
          : [
              ...cubeKeys,
              ...(n < 6
                ? variants("RUF", ["w", "w'"])
                : ["Rw", "Rw'", "Uw", "Uw'", "3Rw", "3Rw'"]),
            ],
      notation:
        "Use U D L R F B for faces and x y z for rotations. Add ' to reverse a turn or 2 for a half turn." +
        (n > 2 ? " Use Rw for two right layers." : "") +
        (n >= 4 ? " Use 3Rw for three layers." : "") +
        (n % 2 ? " M E S turn middle slices." : ""),
    },
  ]
})
export const events = Object.fromEntries([
  ...cubes,
  [
    "pyram",
    {
      name: "Pyraminx",
      cases: [
        ["Tip and layer turns", "R U R' L' U' L r u'", true],
        ["Tips", "u l r b"],
      ],
      keys: variants("ULRBulrb"),
      columns: 4,
      notation:
        "U L R B turn two layers. Lowercase letters turn only the tips.",
    },
  ],
  [
    "skewb",
    {
      name: "Skewb",
      cases: [
        ["Corner cycle", "R' L R L'", true],
        ["Four axes", "U R L B"],
      ],
      keys: variants("RULB"),
      columns: 4,
      notation:
        "R U L B turn around corner axes by 120°. Add ' for the reverse.",
    },
  ],
  [
    "minx",
    {
      name: "Megaminx",
      cases: [
        ["Wide turns", "R++ D-- R-- D++ U'", true],
        ["Face turns", "R U R' U' F U F'"],
      ],
      keys: ["R++", "R--", "D++", "D--", ...variants("URFL")],
      columns: 4,
      notation:
        "R++ R-- D++ D-- turn wide layers by 144°. U R F L D B turn single faces by 72°.",
    },
  ],
  [
    "clock",
    {
      name: "Clock",
      cases: [
        ["Both sides", "UR3+ DR2- DL4+ UL1+ U2- R3+ y2 ALL4+"],
        ["Linked hands", "UR2+ DR3+ ALL1-", true],
      ],
      keys: [
        "UR1+",
        "DR1+",
        "DL1+",
        "UL1+",
        "U1+",
        "R1+",
        "D1+",
        "L1+",
        "ALL1+",
        "ALL1-",
        "y2",
      ],
      columns: 4,
      notation:
        "UR3+ raises the upper-right pin and turns three hours clockwise. Use - for reverse and y2 to flip. Standalone pins cannot be inverted.",
    },
  ],
  [
    "sq1",
    {
      name: "Square-1",
      cases: [
        ["Shape change", "(1,0) / (3,0) /"],
        ["Restore cube shape", "/ (-3,0) / (-1,0)", true],
      ],
      keys: [
        "(1,0)",
        "(-1,0)",
        "(0,1)",
        "(0,-1)",
        "(3,0)",
        "(0,3)",
        "(0,-3)",
        "/",
      ],
      columns: 4,
      notation:
        "(a,b) rotates the top and bottom in 30° units. / flips the right half when both layers align.",
    },
  ],
])
