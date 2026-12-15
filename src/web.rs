use super::*;
use std::cell::RefCell;

#[derive(Default)]
struct Session {
    cube: Cube,
    side: Option<Puzzle>,
    input: String,
    output: String,
    frame: Vec<f32>,
    selection: Vec<u8>,
}
thread_local! {static SESSION:RefCell<Session>=RefCell::default();}
#[no_mangle]
pub extern "C" fn init(id: usize) {
    SESSION.with_borrow_mut(|s| {
        if let Some(c) = Cube::new(id) {
            s.cube = c;
            s.side = None
        } else {
            s.side = Some(Puzzle::new(match id {
                8 => Event::Pyraminx,
                9 => Event::Skewb,
                10 => Event::Megaminx,
                11 => Event::Square1,
                _ => Event::Clock,
            }))
        }
    })
}
#[no_mangle]
pub extern "C" fn push(code: u32) {
    SESSION.with_borrow_mut(|s| s.input.push(char::from_u32(code).unwrap_or('�')))
}
impl Session {
    fn run(&mut self, op: u32, t: f32) -> Result<i32, ParseError> {
        let input = std::mem::take(&mut self.input);
        if let Some(p) = &mut self.side {
            let event = p.event();
            match op {
                0 => self.output = event.parse(&input)?.join(" "),
                1 => self.output = event.inverse(&input)?,
                2 => p.execute(&input)?,
                3 => *p = Puzzle::new(event),
                5 => {
                    let mut preview = p.clone();
                    if !input.is_empty() {
                        let moves = event.parse(&input)?;
                        let [m] = moves.as_slice() else {
                            return Err(ParseError(0));
                        };
                        preview.step(m, t).map_err(|_| ParseError(0))?;
                    }
                    self.frame.clear();
                    if event == Event::Clock {
                        let c = preview.clock();
                        self.frame.extend([c.back as u8 as f32, c.pins as f32]);
                        self.frame
                            .extend(c.hands.iter().flatten().map(|&n| n as f32));
                    }
                    for panel in preview.panels() {
                        self.frame
                            .extend([panel.color as f32, panel.points.len() as f32]);
                        self.frame.extend(panel.normal);
                        self.frame.extend(panel.points.iter().flatten().copied());
                    }
                    return Ok(self.frame.len() as i32);
                }
                _ => return Err(ParseError(0)),
            }
        } else {
            let alg: Algorithm = input.parse()?;
            self.cube.validate(&alg)?;
            match op {
                0 => self.output = alg.to_string(),
                1 => self.output = alg.inverse().to_string(),
                2 => self.cube.apply(&alg),
                3 => self.cube = Cube::new(self.cube.size()).unwrap(),
                4 => {
                    let [m] = alg.0.as_slice() else {
                        return Err(ParseError(0));
                    };
                    self.selection = self
                        .cube
                        .pieces()
                        .iter()
                        .map(|p| m.affects_size(p.position, self.cube.size()) as u8)
                        .collect();
                    return Ok(m.axis() as i32 * 5 + m.quarter_turns() as i32 + 2);
                }
                _ => return Err(ParseError(0)),
            }
        }
        Ok(self.output.len() as i32)
    }
}
#[no_mangle]
pub extern "C" fn run(op: u32, t: f32) -> i32 {
    SESSION.with_borrow_mut(|s| s.run(op, t).unwrap_or_else(|e| -(e.0 as i32) - 1))
}
#[no_mangle]
pub extern "C" fn output() -> *const u8 {
    SESSION.with_borrow(|s| s.output.as_ptr())
}
#[no_mangle]
pub extern "C" fn selection() -> *const u8 {
    SESSION.with_borrow(|s| s.selection.as_ptr())
}
#[no_mangle]
pub extern "C" fn frame() -> *const f32 {
    SESSION.with_borrow(|s| s.frame.as_ptr())
}
#[no_mangle]
pub extern "C" fn pieces() -> *const Piece {
    SESSION.with_borrow(|s| s.cube.pieces().as_ptr())
}
#[no_mangle]
pub extern "C" fn solved() -> bool {
    SESSION.with_borrow(|s| {
        s.side
            .as_ref()
            .map_or_else(|| s.cube.is_solved(), Puzzle::is_solved)
    })
}
