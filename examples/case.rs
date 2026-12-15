use turnkit::{Algorithm, Cube};
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let alg: Algorithm = "R U R' U R U2 R'".parse()?;
    let mut cube = Cube::default();
    cube.apply(&alg.inverse());
    assert!(!cube.is_solved());
    for &m in &alg.0 {
        cube.turn(m);
        println!("{m} solved={}", cube.is_solved());
    }
    assert!(cube.is_solved());
    Ok(())
}
