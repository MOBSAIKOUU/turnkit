use std::f32::consts::PI;
pub type Point = [f32; 3];
pub fn add(a: Point, b: Point) -> Point {
    std::array::from_fn(|i| a[i] + b[i])
}
pub fn scale(a: Point, s: f32) -> Point {
    a.map(|x| x * s)
}
pub fn dot(a: Point, b: Point) -> f32 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn cross(a: Point, b: Point) -> Point {
    std::array::from_fn(|i| a[(i + 1) % 3] * b[(i + 2) % 3] - a[(i + 2) % 3] * b[(i + 1) % 3])
}
fn mix(a: Point, b: Point, t: f32) -> Point {
    add(scale(a, 1. - t), scale(b, t))
}
fn unit(a: Point) -> Point {
    scale(a, 1. / dot(a, a).sqrt())
}
fn rotate(p: Point, n: Point, angle: f32) -> Point {
    let (s, c) = angle.sin_cos();
    add(
        add(scale(p, c), scale(cross(n, p), s)),
        scale(n, dot(p, n) * (1. - c)),
    )
}
fn center(points: &[Point]) -> Point {
    scale(
        points.iter().copied().fold([0.; 3], add),
        1. / points.len() as f32,
    )
}

#[derive(Clone, Debug)]
pub struct Panel {
    pub color: usize,
    pub points: Vec<Point>,
    pub normal: Point,
    pub(crate) anchor: Point,
}
impl Panel {
    fn new(color: usize, points: Vec<Point>) -> Self {
        let anchor = center(&points);
        let mut normal = unit(cross(
            add(points[1], scale(points[0], -1.)),
            add(points[2], scale(points[0], -1.)),
        ));
        if dot(normal, anchor) < 0. {
            normal = scale(normal, -1.)
        }
        Self {
            color,
            points,
            normal,
            anchor,
        }
    }
    pub(crate) fn spin(&mut self, axis: Point, angle: f32) {
        for v in self
            .points
            .iter_mut()
            .chain([&mut self.normal, &mut self.anchor])
        {
            *v = rotate(*v, axis, angle);
        }
    }
}

pub fn tetra() -> [Point; 4] {
    let h = 8_f32.sqrt() / 3.;
    [
        [0., -1., 0.],
        [-h * 0.8660254, 1. / 3., h / 2.],
        [h * 0.8660254, 1. / 3., h / 2.],
        [0., 1. / 3., -h],
    ]
}
pub fn pyraminx() -> Vec<Panel> {
    let mut out = vec![];
    for face in 0..4 {
        let mut vertices = tetra().to_vec();
        vertices.remove(face);
        let at = |i, j| center(&[vertices[i], vertices[i], vertices[j]]);
        let mid = center(&vertices);
        for i in 0..3 {
            let j = (i + 1) % 3;
            let k = (i + 2) % 3;
            for tri in [
                [vertices[i], at(i, j), at(i, k)],
                [at(i, j), at(i, k), mid],
                [at(i, j), at(j, i), mid],
            ] {
                out.push(Panel::new([2, 0, 5, 4][face], tri.to_vec()))
            }
        }
    }
    out
}
pub fn skewb() -> Vec<Panel> {
    let mut out = vec![];
    for face in 0..6 {
        let color = [0, 1, 3, 2, 4, 5][face];
        let axis = face / 2;
        let sign = if face % 2 == 0 { 1. } else { -1. };
        let corners = [[-1., -1.], [1., -1.], [1., 1.], [-1., 1.]].map(|[x, y]| {
            let mut v = [sign; 3];
            v[(axis + 1) % 3] = x;
            v[(axis + 2) % 3] = y;
            scale(v, 0.6)
        });
        let edges: Vec<_> = (0..4)
            .map(|i| mix(corners[i], corners[(i + 1) % 4], 0.5))
            .collect();
        for i in 0..4 {
            out.push(Panel::new(
                color,
                vec![corners[i], edges[i], edges[(i + 3) % 4]],
            ))
        }
        out.push(Panel::new(color, edges))
    }
    out
}

// The 12 face normals are the vertices of the dual icosahedron.
pub fn normals() -> Vec<Point> {
    let mut n = vec![[0., -1., 0.]];
    for i in 0..5 {
        let a = i as f32 * 2. * PI / 5.;
        n.push(unit([2. * a.sin(), -1., 2. * a.cos()]))
    }
    n.extend_from_within(..6);
    for v in &mut n[6..] {
        *v = scale(*v, -1.)
    }
    n
}
pub fn megaminx() -> Vec<Panel> {
    let mut out = vec![];
    let ns = normals();
    for (face, &n) in ns.iter().enumerate() {
        let mut vertices = vec![];
        for (i, &a) in ns.iter().enumerate() {
            if !(0.44..0.45).contains(&dot(a, n)) {
                continue;
            }
            for &b in &ns[i + 1..] {
                if (0.44..0.45).contains(&dot(b, n)) && (0.44..0.45).contains(&dot(a, b)) {
                    vertices.push(unit(add(n, add(a, b))));
                }
            }
        }
        let x = cross(n, vertices[0]);
        let y = cross(n, x);
        vertices.sort_by(|a, b| {
            dot(y, *a)
                .atan2(dot(x, *a))
                .total_cmp(&dot(y, *b).atan2(dot(x, *b)))
        });
        let c = center(&vertices);
        // Wider corner pieces leave a short outer edge and a flared inner edge.
        let cut = 0.405;
        let inner: Vec<_> = vertices.iter().map(|&p| mix(p, c, 0.53)).collect();
        let color = [3, 5, 0, 7, 2, 8, 9, 4, 1, 6, 10, 11][face];
        for i in 0..5 {
            let j = (i + 1) % 5;
            let k = (i + 4) % 5;
            let a = vertices[i];
            let b = vertices[j];
            out.push(Panel::new(
                color,
                vec![a, mix(a, b, cut), inner[i], mix(a, vertices[k], cut)],
            ));
            out.push(Panel::new(
                color,
                vec![mix(a, b, cut), mix(a, b, 1. - cut), inner[j], inner[i]],
            ))
        }
        out.push(Panel::new(color, inner))
    }
    out
}

pub fn cut() -> Point {
    let (s, c) = (PI / 12.).sin_cos();
    [c, 0., s]
}
pub fn square() -> Vec<Panel> {
    // Half-height of the belt in units of the puzzle's half-height.
    const BELT: f32 = 0.32;
    let mut out = vec![];
    let edge = |i: i32, y: f32| {
        let (s, c) = ((i as f32 * 30. + 15.).to_radians()).sin_cos();
        scale(
            [s, y * c.abs().max(s.abs()), -c],
            0.6 / c.abs().max(s.abs()),
        )
    };
    let color = |p: Point| {
        if p[0].abs() > p[2].abs() {
            if p[0] > 0. {
                0
            } else {
                1
            }
        } else if p[2] > 0. {
            4
        } else {
            5
        }
    };
    for sign in [-1., 1.] {
        let y = sign;
        for i in [0, 2, 3, 5, 6, 8, 9, 11] {
            let end = if i % 3 == 0 { i + 2 } else { i + 1 };
            let mut top = vec![[0., y * 0.6, 0.]];
            top.extend((i..=end).map(|j| edge(j, y)));
            let anchor = center(&top);
            out.push(Panel::new(if sign < 0. { 2 } else { 3 }, top));
            for j in i..end {
                let p = edge(j, y);
                let q = edge(j + 1, y);
                let mut panel = Panel::new(
                    color(mix(p, q, 0.5)),
                    vec![p, q, edge(j + 1, y * BELT), edge(j, y * BELT)],
                );
                panel.anchor = anchor;
                out.push(panel)
            }
        }
    }
    for (a, b) in [(0, 1), (1, 4), (4, 6), (6, 7), (7, 10), (10, 12)] {
        let p = edge(a, -BELT);
        let q = edge(b, -BELT);
        out.push(Panel::new(
            color(mix(p, q, 0.5)),
            vec![p, q, edge(b, BELT), edge(a, BELT)],
        ))
    }
    out
}
