#[derive(Clone, Debug, Default)]
pub struct Clock {
    pub hands: [[i8; 9]; 2],
    pub back: bool,
    pub pins: u8,
}
pub(crate) fn pins(name: &str) -> Option<u8> {
    Some(match name {
        "UL" => 1,
        "UR" => 2,
        "DL" => 4,
        "DR" => 8,
        "U" => 3,
        "R" => 10,
        "D" => 12,
        "L" => 5,
        "ALL" => 15,
        _ => return None,
    })
}
impl Clock {
    pub(crate) fn execute(&mut self, token: &str) -> Result<(), ()> {
        if token == "y2" {
            self.back = !self.back;
            self.pins = 0;
            return Ok(());
        }
        if let Some(mask) = pins(token) {
            self.pins |= mask;
            return Ok(());
        }
        let (name, amount) = token.split_at(token.len().checked_sub(2).ok_or(())?);
        let [digit, sign] = amount.as_bytes() else {
            return Err(());
        };
        if !digit.is_ascii_digit() || !b"+-".contains(sign) {
            return Err(());
        }
        let n = (digit - b'0') as i8 * if *sign == b'+' { 1 } else { -1 };
        let mask = pins(name).ok_or(())?;
        let side = self.back as usize;
        let mut active = [false; 9];
        for (pin, offset) in [0, 1, 3, 4].into_iter().enumerate() {
            if mask & (1 << pin) != 0 {
                for i in [0, 1, 3, 4] {
                    active[offset + i] = true
                }
            }
        }
        for (i, on) in active.into_iter().enumerate() {
            if !on {
                continue;
            }
            self.hands[side][i] = (self.hands[side][i] + n).rem_euclid(12);
            if [0, 2, 6, 8].contains(&i) {
                let mirror = i / 3 * 3 + 2 - i % 3;
                self.hands[1 - side][mirror] = (self.hands[1 - side][mirror] - n).rem_euclid(12);
            }
        }
        self.pins = 0;
        Ok(())
    }
}
