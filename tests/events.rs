use turnkit::*;
use Event::*;
#[test]
fn sizes() {
    for n in 2..=7 {
        let mut c = Cube::new(n).unwrap();
        let alg: Algorithm = if n >= 4 { "Rw U B2 Fw'" } else { "R U B2 F'" }
            .parse()
            .unwrap();
        c.apply(&alg);
        assert!(!c.is_solved());
        c.apply(&alg.inverse());
        assert_eq!(c, Cube::new(n).unwrap());
        c.execute("x y z").unwrap();
        assert!(c.is_solved());
        if n == 2 {
            assert!(c.execute("M").is_err())
        }
    }
}
fn center(p: &Panel) -> [i32; 3] {
    std::array::from_fn(|i| {
        (p.points.iter().map(|v| v[i]).sum::<f32>() * 1000. / p.points.len() as f32).round() as i32
    })
}
#[test]
fn rigid_moves_permute_slots() {
    for (e, alg) in [
        (Skewb, "R L B U F r l b UFR ULF URB x y z"),
        (Pyraminx, "U R B L u r b l Dw y"),
        (Megaminx, "R++ D-- U F R L D B Br Bl Dfr Dbr x y z"),
    ] {
        let mut puzzle = Puzzle::new(e);
        let mut slots: Vec<_> = puzzle.panels().iter().map(center).collect();
        slots.sort();
        for m in alg.split_whitespace() {
            puzzle.execute(m).unwrap();
            let mut after: Vec<_> = puzzle.panels().iter().map(center).collect();
            after.sort();
            let missing = after.iter().filter(|x| !slots.contains(x)).count();
            assert!(after == slots, "{e:?} {m} displaced {missing} panels");
        }
    }
}
#[test]
fn inverse() {
    for (e, alg) in [
        (Skewb, "R U' L B S x y H"),
        (Pyraminx, "U R B' l"),
        (Megaminx, "R++ D-- U F R"),
        (Square1, "(1,0) / (3,0) /"),
        (Event::Clock, "UR3+ L2- y2 ALL2+"),
    ] {
        let mut puzzle = Puzzle::new(e);
        puzzle.execute(alg).unwrap();
        assert!(!puzzle.is_solved(), "{e:?}");
        puzzle.execute(&e.inverse(alg).unwrap()).unwrap();
        assert!(puzzle.is_solved(), "{e:?}");
    }
}
#[test]
fn illegal_slice() {
    let mut puzzle = Puzzle::new(Square1);
    assert!(puzzle.execute("(-1,0)/").is_err());
    assert!(puzzle.is_solved());
}
#[test]
fn clock_linkage() {
    let mut puzzle = Puzzle::new(Event::Clock);
    puzzle.execute("UR3+").unwrap();
    assert_eq!(
        puzzle.clock().hands,
        [[0, 3, 3, 0, 3, 3, 0, 0, 0], [9, 0, 0, 0, 0, 0, 0, 0, 0]]
    );
}
