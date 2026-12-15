use crate::{geometry::*, Clock, ParseError};
use std::f32::consts::PI;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Event {
    Pyraminx,
    Skewb,
    Megaminx,
    Square1,
    Clock,
}
use Event::{Megaminx, Pyraminx, Skewb, Square1};
#[derive(Clone, Debug)]
pub struct Puzzle {
    event: Event,
    panels: Vec<Panel>,
    clock: Clock,
}
fn pair(s: &str) -> Option<(i8, i8)> {
    let (a, b) = s.strip_prefix('(')?.strip_suffix(')')?.split_once(',')?;
    Some((a.parse().ok()?, b.parse().ok()?))
}
fn rotation(event: Event, s: &str) -> Option<(Point, f32, f32)> {
    let dir = if s.ends_with('\'') { -1. } else { 1. };
    let base = s.strip_suffix('\'').unwrap_or(s);
    let (base, count) = if let Some(name) = base.strip_suffix('2') {
        (name, 2.)
    } else if let Some(name) = base.strip_suffix('3') {
        (name, 3.)
    } else {
        (base, 1.)
    };
    let angle = dir * count * 2. * PI / 3.;
    match event {
        Pyraminx => {
            if base == "y" {
                return Some((tetra()[0], angle, -2.));
            }
            // Wide down turns exclude only the upper tip.
            if base == "Dw" {
                return Some(([0., 1., 0.], angle, -0.55));
            }
            if base.len() != 1 {
                return None;
            }
            let i = "ULRB".find(&base.to_uppercase())?;
            Some((
                tetra()[i],
                angle,
                if base == "ULRB".get(i..i + 1)? {
                    0.1
                } else {
                    0.55
                },
            ))
        }
        Skewb => {
            let axis = match base {
                "x" => [1., 0., 0.],
                "y" => [0., -1., 0.],
                "z" => [0., 0., 1.],
                _ => {
                    let v = match base {
                        "U" => [-1., -1., -1.],
                        "UFR" => [1., -1., 1.],
                        "URB" => [1., -1., -1.],
                        "ULF" => [-1., -1., 1.],
                        "F" | "f" => [1., 1., 1.],
                        "R" | "r" => [1., 1., -1.],
                        "L" | "l" => [-1., 1., 1.],
                        "B" | "b" => [-1., 1., -1.],
                        _ => return None,
                    };
                    return Some((scale(v, 1. / 3_f32.sqrt()), angle, 0.));
                }
            };
            Some((axis, dir * count * PI / 2., -2.))
        }
        Megaminx => {
            let ns = normals();
            let step = 2. * PI / 5.;
            match s {
                "R++" | "R--" | "D++" | "D--" => Some((
                    ns[if s.starts_with('R') { 11 } else { 6 }],
                    if s.ends_with('+') {
                        2. * step
                    } else {
                        -2. * step
                    },
                    -0.62,
                )),
                _ => {
                    let face = match base {
                        "y" => return Some((ns[0], step * dir * count, -2.)),
                        "x" => return Some(([1., 0., 0.], PI * dir * count, -2.)),
                        "z" => {
                            let v = add(ns[0], ns[1]);
                            return Some((scale(v, 1. / dot(v, v).sqrt()), PI * dir * count, -2.));
                        }
                        "U" => 0,
                        "F" => 1,
                        "R" => 2,
                        "Br" | "BR" => 3,
                        "Bl" | "BL" => 4,
                        "L" => 5,
                        "D" => 6,
                        "B" => 7,
                        "Dbl" | "DBL" => 8,
                        "Dfl" | "DFL" | "DL" => 9,
                        "Dfr" | "DFR" | "DR" => 10,
                        "Dbr" | "DBR" => 11,
                        _ => return None,
                    };
                    Some((ns[face], step * dir * count, 0.62))
                }
            }
        }
        Square1 if s == "/" => Some((cut(), PI, 0.)),
        _ => None,
    }
}
impl Event {
    pub fn parse(self, input: &str) -> Result<Vec<String>, ParseError> {
        let mut text = input.replace(['’', '′'], "'");
        if self == Square1 {
            text = text
                .chars()
                .filter(|c| !c.is_whitespace())
                .collect::<String>()
                .replace('/', " / ")
                .replace(')', ") ");
        }
        if !text.is_ascii() {
            return Err(ParseError(0));
        }
        let mut moves = Vec::<String>::new();
        for token in text.split_whitespace() {
            match (self, token) {
                (Skewb, "S" | "H'") => moves.extend(["F'", "L", "F", "L'"].map(String::from)),
                (Skewb, "H" | "S'") => moves.extend(["L", "F'", "L'", "F"].map(String::from)),
                _ => moves.push(token.to_owned()),
            }
        }
        for (i, m) in moves.iter().enumerate() {
            let valid = match self {
                Event::Clock => Clock::default().execute(m).is_ok(),
                Square1 if m != "/" => {
                    pair(m).is_some_and(|(a, b)| (-6..=6).contains(&a) && (-6..=6).contains(&b))
                }
                _ => rotation(self, m).is_some(),
            };
            if !valid {
                return Err(ParseError(i));
            }
        }
        Ok(moves)
    }
    pub fn inverse(self, input: &str) -> Result<String, ParseError> {
        let mut result = vec![];
        for m in self.parse(input)?.into_iter().rev() {
            let inv = if let Some((a, b)) = pair(&m) {
                format!("({},{})", -a, -b)
            } else if m == "/" || (self == Event::Clock && m == "y2") {
                m
            } else if m.ends_with('+') {
                m.replace('+', "-")
            } else if m.ends_with('-') {
                m.replace('-', "+")
            } else if self == Event::Clock {
                return Err(ParseError(0));
            } else if let Some(name) = m.strip_suffix('\'') {
                name.to_owned()
            } else {
                format!("{m}'")
            };
            result.push(inv)
        }
        Ok(result.join(" "))
    }
}
impl Puzzle {
    pub fn new(event: Event) -> Self {
        let panels = match event {
            Pyraminx => pyraminx(),
            Skewb => skewb(),
            Megaminx => megaminx(),
            Square1 => square(),
            Event::Clock => vec![],
        };
        Self {
            event,
            panels,
            clock: Clock::default(),
        }
    }
    pub fn event(&self) -> Event {
        self.event
    }
    pub fn panels(&self) -> &[Panel] {
        &self.panels
    }
    pub fn clock(&self) -> &Clock {
        &self.clock
    }
    pub fn is_solved(&self) -> bool {
        if self.event == Event::Clock {
            return self.clock.hands == [[0; 9]; 2];
        }
        let mut normals = [None; 12];
        self.panels
            .iter()
            .all(|p| dot(*normals[p.color].get_or_insert(p.normal), p.normal) > 0.9999)
    }
    pub fn execute(&mut self, input: &str) -> Result<(), ParseError> {
        let mut next = self.clone();
        for (i, m) in self.event.parse(input)?.iter().enumerate() {
            next.step(m, 1.).map_err(|_| ParseError(i))?;
        }
        *self = next;
        Ok(())
    }
    pub(crate) fn step(&mut self, m: &str, t: f32) -> Result<(), ()> {
        if self.event == Event::Clock {
            return self.clock.execute(m);
        }
        if let Some((a, b)) = pair(m) {
            for panel in &mut self.panels {
                let y = panel.anchor[1];
                if y.abs() > 0.2 {
                    panel.spin(
                        [0., 1., 0.],
                        t * PI / 6. * if y < 0. { -(a as f32) } else { b as f32 },
                    )
                }
            }
            return Ok(());
        }
        let (axis, angle, limit) = rotation(self.event, m).ok_or(())?;
        if self.event == Square1 {
            for p in &self.panels {
                if p.points.iter().any(|&v| dot(v, axis) > 0.001)
                    && p.points.iter().any(|&v| dot(v, axis) < -0.001)
                {
                    return Err(());
                }
            }
        }
        for p in &mut self.panels {
            if dot(p.anchor, axis) > limit {
                p.spin(axis, t * angle)
            }
        }
        Ok(())
    }
}
