//! A desktop of the nineties that belongs to Kasane Teto: platinum gray windows over purple robots.
//!
//! Crimson has one meaning, it marks what is on or selected. What is under the mouse is purple and
//! the errors are brown, so they are never taken for a selection.

use crate::*;

pub static LOOK: Look = Look {
    id: "tetos",
    name: Text {
        en: "TetOS 4.1",
        tr: "TetOS 4.1",
    },
    description: Text {
        en: "Platinum gray windows over purple robots, with the face and the drills of Kasane Teto.",
        tr: "Mor robotların üstünde açık gri pencereler, Kasane Teto'nun yüzü ve matkap saçıyla.",
    },
    dark: false,
    colors: Palette {
        sunken: rgb(0xc9c9cd),
        surface: rgb(0xdbdbdb),
        chrome: rgb(0xdbdbdb),
        elevated: rgb(0xe4e4e4),
        border: rgb(0x8f8f96),
        border_strong: rgb(0x27292a),
        scrollbar: rgb(0x8f8f96),
        text: rgb(0x111113),
        text_secondary: rgb(0x36363c),
        text_muted: rgb(0x505057),
        accent: rgb(0xba3b52),
        accent_hover: rgb(0xa02f45),
        accent_text: rgb(0x8a1c34),
        on_accent: rgb(0xffffff),
        mark: rgb(0xba3b52),
        progress: rgb(0xba3b52),
        hover: rgb(0xcdcde2),
        pressed: rgb(0xc1c1d6),
        selected: rgb(0xcfcfd3),
        input: rgb(0xfdfdfd),
        success: rgb(0x1d5a31),
        warning: rgb(0x6b4e00),
        danger: rgb(0x823600),
        danger_tint: rgb(0xf5dcc4),
        on_danger: rgb(0xffffff),
        select: rgb(0x60609e),
        on_select: rgb(0xffffff),
    },
    bar: Fill::Solid(rgb(0xdbdbdb)),
    bar_text: rgb(0x111113),
    bar_line: None,
    button: Fill::Solid(rgb(0xe4e4e4)),
    button_text: rgb(0x111113),
    accent_fill: Fill::Solid(rgb(0xba3b52)),
    caption: Caption {
        fill: Fill::Solid(rgb(0xffffff)),
        pattern: Pattern::Lines(rgb(0x9a9aa1)),
        text: rgb(0x111113),
        label: Some(rgb(0xdbdbdb)),
        idle: Fill::Solid(rgb(0xdbdbdb)),
        idle_text: rgb(0x505057),
        centered: false,
    },
    round: 0.0,
    border_width: 0.0,
    edges: Some(Edges {
        raised: Edge {
            outer: (rgb(0x27292a), rgb(0x27292a)),
            inner: Some((rgb(0xffffff), rgb(0x8f8f96))),
        },
        sunken: Edge {
            outer: (rgb(0x8f8f96), rgb(0xffffff)),
            inner: Some((rgb(0x27292a), rgb(0x27292a))),
        },
        thin: Edge {
            outer: (rgb(0x27292a), rgb(0x27292a)),
            inner: Some((rgb(0xffffff), rgb(0xdbdbdb))),
        },
        well: Edge {
            outer: (rgb(0x8f8f96), rgb(0xffffff)),
            inner: None,
        },
        accent: Edge {
            outer: (rgb(0x27292a), rgb(0x27292a)),
            inner: Some((rgb(0xdc8496), rgb(0x7d1f33))),
        },
    }),
    shadow: None,
    highlight: None,
    fonts: &["Verdana", "Geneva", "Segoe UI"],
    bar_weight: 500,
    bar_text_size: 0.938,
    art: Some((1.0, 1.0)),
    desktop: None,
    sign: Sign::Drill {
        idle: rgb(0xb8718a),
        line: rgb(0x27292a),
    },
    slider: Slider::Drill(rgb(0xba3b52), rgb(0xd28198), rgb(0x560916)),
    banner: Some(Banner {
        fill: Fill::Solid(rgb(0x60609e)),
        text: "TetOS 4.1",
        color: rgb(0xffffff),
        width: 44.0,
        fonts: &["Garamond", "Baskerville Old Face", "Palatino Linotype", "Georgia"],
    }),
    start: None,
    swatches: &[],
};
