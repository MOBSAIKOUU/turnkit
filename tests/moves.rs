use turnkit::*;
#[test]
fn identities() {
    for m in "U D L R F B Uw Dw Lw Rw Fw Bw M E S x y z".split_whitespace() {
        let mut cube = Cube::default();
        cube.execute(&m.repeat(4)).unwrap();
        assert_eq!(cube, Cube::default());
    }
    for (m, expanded) in [
        ("x", "R M' L'"),
        ("y", "U E' D'"),
        ("z", "F S B'"),
        ("r", "R M'"),
        ("u", "U E'"),
        ("f", "F S"),
    ] {
        let mut cube = Cube::default();
        cube.execute(expanded).unwrap();
        let mut other = Cube::default();
        other.execute(m).unwrap();
        assert_eq!(cube, other)
    }
}
#[test]
fn native_groups_and_slices() {
    for (input, turns) in [
        ("[R,U]2", "R U R' U' R U R' U'"),
        ("[F: (R U)2]", "F R U R U F'"),
        ("(R U)'", "U' R'"),
        ("2R", "Rw R'"),
        ("2-3Rw", "3Rw R'"),
        ("M", "3Lw L'"),
        ("4Rw", "x"),
    ] {
        let mut cube = Cube::new(4).unwrap();
        let mut other = cube.clone();
        cube.execute(input).unwrap();
        other.execute(turns).unwrap();
        assert_eq!(cube, other);
    }
    for bad in ["[R,]", "[R,U", "(R)10001", "((R)5000)3", "3-2Rw"] {
        assert!(bad.parse::<Algorithm>().is_err())
    }
}

#[test]
fn directions() {
    for (m, expected) in [("R", [1, -1, -1]), ("U", [-1, -1, 1]), ("F", [1, 1, 1])] {
        let mut cube = Cube::default();
        cube.execute(m).unwrap();
        assert_eq!(cube.pieces()[20].position, expected);
    }
}
#[test]
fn case_and_error() {
    let mut c = Cube::default();
    assert!(c.execute("R U Q").is_err());
    assert_eq!(c, Cube::default());
    let alg: Algorithm = "RUR’ U R U2' R'".parse().unwrap();
    c.apply(&alg.inverse());
    assert!(!c.is_solved());
    c.apply(&alg);
    assert_eq!(c, Cube::default());
    c.execute("xyz").unwrap();
    assert!(c.is_solved());
    c.execute(&"R U R' U' ".repeat(6)).unwrap();
    assert!(c.is_solved());
}
