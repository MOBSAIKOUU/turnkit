//! Integer turns for 2×2 through 7×7. Even sizes use double coordinates.
use std::{fmt, str::FromStr};

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Move {
    face: u8,
    first: usize,
    width: usize,
    amount: i8,
}

impl Move {
    pub fn inverse(mut self) -> Self {
        self.amount *= -1;
        self
    }
    pub fn axis(self) -> usize {
        match self.face {
            b'R' | b'L' | b'M' | b'x' => 0,
            b'U' | b'D' | b'E' | b'y' => 1,
            _ => 2,
        }
    }
    pub fn quarter_turns(self) -> i8 {
        if b"RDFESxz".contains(&self.face) {
            self.amount
        } else {
            -self.amount
        }
    }
    pub fn affects(self, position: [i8; 3]) -> bool {
        self.affects_size(position, 3)
    }
    pub fn valid(self, size: usize) -> bool {
        if b"MES".contains(&self.face) {
            size > 2
        } else {
            self.width <= size
        }
    }
    pub fn affects_size(self, position: [i8; 3], size: usize) -> bool {
        let layer = position[self.axis()];
        let step = if size % 2 == 0 { 2 } else { 1 };
        let distance = if b"RDF".contains(&self.face) {
            layer
        } else {
            -layer
        };
        let depth = 1 + (size as i8 - 1 - 2 * distance / step) / 2;
        match self.face {
            b'x' | b'y' | b'z' => true,
            b'M' | b'E' | b'S' => {
                if size % 2 == 1 {
                    layer == 0
                } else {
                    depth > 1 && depth < size as i8
                }
            }
            _ => (self.first..=self.width).contains(&(depth as usize)),
        }
    }
}
impl fmt::Display for Move {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        if self.first > 1 && self.first != self.width {
            write!(f, "{}-", self.first)?;
        }
        if self.width > 2 || self.first > 1 {
            write!(f, "{}", self.width)?;
        }
        write!(
            f,
            "{}{}{}{}",
            self.face as char,
            if self.width > self.first { "w" } else { "" },
            if self.amount.abs() == 2 { "2" } else { "" },
            if self.amount < 0 { "'" } else { "" }
        )
    }
}

#[derive(Debug, Clone, Default, Eq, PartialEq)]
pub struct Algorithm(pub Vec<Move>);
impl Algorithm {
    pub fn inverse(&self) -> Self {
        Self(self.0.iter().rev().map(|m| m.inverse()).collect())
    }
}
impl fmt::Display for Algorithm {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        for (i, m) in self.0.iter().enumerate() {
            if i > 0 {
                write!(f, " ")?
            }
            write!(f, "{m}")?
        }
        Ok(())
    }
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParseError(pub usize);
impl fmt::Display for ParseError {
    fn fmt(&self, f: &mut fmt::Formatter) -> fmt::Result {
        write!(f, "Invalid move at character {}", self.0 + 1)
    }
}
impl std::error::Error for ParseError {}
impl FromStr for Algorithm {
    type Err = ParseError;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        let mut it = s.chars().enumerate().peekable();
        let parsed = Self::sequence(&mut it, 0)?;
        if let Some((i, _)) = it.next() {
            return Err(ParseError(i));
        }
        Ok(parsed)
    }
}

impl Algorithm {
    fn sequence(
        it: &mut std::iter::Peekable<std::iter::Enumerate<std::str::Chars<'_>>>,
        depth: usize,
    ) -> Result<Self, ParseError> {
        const MAX_MOVES: usize = 10_000;
        let mut moves = vec![];
        while let Some(&(i, c)) = it.peek() {
            if ")],:".contains(c) {
                break;
            }
            it.next();
            if c == '(' || c == '[' {
                if depth >= 32 {
                    return Err(ParseError(i));
                }
                let mut group = Self::sequence(it, depth + 1)?;
                if group.0.is_empty() {
                    return Err(ParseError(i));
                }
                if c == '[' {
                    let Some((_, sep @ (',' | ':'))) = it.next() else {
                        return Err(ParseError(i));
                    };
                    let right = Self::sequence(it, depth + 1)?;
                    if right.0.is_empty() {
                        return Err(ParseError(i));
                    }
                    let left_inverse = group.inverse();
                    group.0.extend_from_slice(&right.0);
                    group.0.extend(left_inverse.0);
                    if sep == ',' {
                        group.0.extend(right.inverse().0);
                    }
                }
                let close = if c == '(' { ')' } else { ']' };
                if it.next_if(|t| t.1 == close).is_none() {
                    return Err(ParseError(i));
                }
                let mut times = None;
                while let Some((_, digit)) = it.next_if(|t| t.1.is_ascii_digit()) {
                    let next = times.unwrap_or(0) * 10 + digit.to_digit(10).unwrap() as usize;
                    if next > MAX_MOVES {
                        return Err(ParseError(i));
                    }
                    times = Some(next);
                }
                let times = times.unwrap_or(1);
                if times == 0 || group.0.len() > (MAX_MOVES - moves.len()) / times {
                    return Err(ParseError(i));
                }
                if it.next_if(|t| t.1 == '\'').is_some() {
                    group = group.inverse()
                }
                for _ in 0..times {
                    moves.extend_from_slice(&group.0)
                }
                continue;
            }
            if c.is_whitespace() {
                continue;
            }
            let (start, c) = if ('1'..='7').contains(&c) && it.next_if(|x| x.1 == '-').is_some() {
                (
                    c.to_digit(10).unwrap() as usize,
                    it.next().ok_or(ParseError(i))?.1,
                )
            } else {
                (0, c)
            };
            let (prefix, c) = if ('2'..='7').contains(&c) {
                (
                    c.to_digit(10).unwrap() as usize,
                    it.next().ok_or(ParseError(i))?.1,
                )
            } else {
                (0, c)
            };
            if !"URFDLBurfdlbMESxyz".contains(c) {
                return Err(ParseError(i));
            }
            let wide = "urfdlb".contains(c)
                || ("URFDLB".contains(c) && it.next_if(|x| x.1 == 'w').is_some());
            if (prefix > 0 && !"URFDLB".contains(c)) || (start > 0 && (!wide || prefix < start)) {
                return Err(ParseError(i));
            }
            let width = if wide { prefix.max(2) } else { prefix.max(1) };
            let first = if wide { start.max(1) } else { width };
            let face = if wide { c.to_ascii_uppercase() } else { c } as u8;
            let mut amount = if it.next_if(|x| x.1 == '2').is_some() {
                2
            } else {
                1
            };
            if it.next_if(|x| "'’′".contains(x.1)).is_some() {
                amount = -amount
            }
            if moves.len() >= MAX_MOVES {
                return Err(ParseError(i));
            }
            moves.push(Move {
                face,
                first,
                width,
                amount,
            });
        }
        Ok(Self(moves))
    }
}

#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(C)]
pub struct Piece {
    pub position: [i8; 3],
    pub basis: [[i8; 3]; 3],
}
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Cube {
    size: usize,
    pieces: Vec<Piece>,
}
impl Default for Cube {
    fn default() -> Self {
        Self::new(3).unwrap()
    }
}
impl Cube {
    pub fn new(size: usize) -> Option<Self> {
        if !(2..=7).contains(&size) {
            return None;
        }
        let pieces = (0..size.pow(3))
            .map(|i| {
                let position = [1, size, size * size].map(|d| {
                    let p = 2 * ((i / d) % size) as i8 - size as i8 + 1;
                    if size % 2 == 0 {
                        p
                    } else {
                        p / 2
                    }
                });
                Piece {
                    position,
                    basis: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
                }
            })
            .collect();
        Some(Self { size, pieces })
    }
    pub fn size(&self) -> usize {
        self.size
    }
    pub fn pieces(&self) -> &[Piece] {
        &self.pieces
    }
    pub fn validate(&self, a: &Algorithm) -> Result<(), ParseError> {
        for (i, m) in a.0.iter().enumerate() {
            if !m.valid(self.size) {
                return Err(ParseError(i));
            }
        }
        Ok(())
    }
    pub fn turn(&mut self, m: Move) {
        assert!(m.valid(self.size), "Move is unavailable on this puzzle");
        let a = (m.axis() + 1) % 3;
        let b = (m.axis() + 2) % 3;
        for piece in &mut self.pieces {
            if !m.affects_size(piece.position, self.size) {
                continue;
            }
            for v in std::iter::once(&mut piece.position).chain(&mut piece.basis) {
                for _ in 0..m.quarter_turns().rem_euclid(4) {
                    (v[a], v[b]) = (-v[b], v[a]);
                }
            }
        }
    }
    pub fn apply(&mut self, algorithm: &Algorithm) {
        for &m in &algorithm.0 {
            self.turn(m)
        }
    }
    pub fn execute(&mut self, s: &str) -> Result<(), ParseError> {
        let alg = s.parse()?;
        self.validate(&alg)?;
        self.apply(&alg);
        Ok(())
    }
    /// Uniform faces, ignoring whole-cube rotations and center twists.
    pub fn is_solved(&self) -> bool {
        let mut colors = [None; 6];
        for (i, p) in self.pieces.iter().enumerate() {
            for (axis, div) in [1, self.size, self.size * self.size]
                .into_iter()
                .enumerate()
            {
                let side = match (i / div) % self.size {
                    0 => -1,
                    n if n == self.size - 1 => 1,
                    _ => 0,
                };
                if side == 0 {
                    continue;
                }
                let normal = p.basis[axis].map(|x| x * side);
                let slot = &mut colors[axis * 2 + usize::from(side > 0)];
                if *slot.get_or_insert(normal) != normal {
                    return false;
                }
            }
        }
        true
    }
}
