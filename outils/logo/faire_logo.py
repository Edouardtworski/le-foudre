#!/usr/bin/env python3
# Redessine le logo « Foudre & Flacons » en tracés (aucune police à charger dans la page).
# Sorties dans out/ : logo.svg (emblème détaillé + nom + devise), marque.svg (version simplifiée),
# bandeau.svg (marque + nom sur une ligne), icone.svg (carré plein pour l'écran d'accueil) et leurs PNG.
# Polices libres (licence OFL) : Montserrat (nom, devise), Libre Baskerville (monogramme).
import math, os, subprocess, sys
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
import uharfbuzz as hb

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = HERE + "/out"
os.makedirs(OUT, exist_ok=True)
G = "#17351F"   # vert du logo (mesuré sur l'image)
C = "#F8F5EE"   # crème du fond


def n(v):
    return ("%.2f" % v).rstrip("0").rstrip(".")


class Face:
    def __init__(s, fn):
        s.tt = TTFont(fn)
        s.gs = s.tt.getGlyphSet()
        s.upem = s.tt["head"].unitsPerEm
        s.cap = s.tt["OS/2"].sCapHeight
        s.order = s.tt.getGlyphOrder()
        s.hb = hb.Font(hb.Face(hb.Blob.from_file_path(fn)))

    def shape(s, text):
        buf = hb.Buffer()
        buf.add_str(text)
        buf.guess_segment_properties()
        hb.shape(s.hb, buf, {"kern": True})
        return [(s.order[i.codepoint], p.x_advance) for i, p in zip(buf.glyph_infos, buf.glyph_positions)]

    def run(s, text, size, x, y, track=0.0, sx=1.0):
        """tracé du texte, ligne de base en y, départ en x ; renvoie (d, boîte)"""
        k = size / s.upem
        d, cur = [], x
        bp = BoundsPen(s.gs)
        for g, adv in s.shape(text):
            pen = SVGPathPen(s.gs, ntos=n)
            t = (k * sx, 0, 0, -k, cur, y)
            s.gs[g].draw(TransformPen(pen, t))
            s.gs[g].draw(TransformPen(bp, t))
            c = pen.getCommands()
            if c:
                d.append(c)
            cur += adv * k * sx + track
        return " ".join(d), bp.bounds

    def centered(s, text, size, cx, y, track=0.0, sx=1.0):
        _, b = s.run(text, size, 0, y, track, sx)
        return s.run(text, size, cx - (b[0] + b[2]) / 2, y, track, sx)

    def fit(s, text, cap_h, cx, y_base, width):
        """texte centré en cx, hauteur de capitale cap_h, étiré à « width » par l'interlettrage"""
        size = cap_h * s.upem / s.cap
        _, b = s.run(text, size, 0, y_base)
        track = (width - (b[2] - b[0])) / (len(text) - 1)
        return s.centered(text, size, cx, y_base, track)


MB = Face(HERE + "/f/montserrat-600.ttf")
MM = Face(HERE + "/f/montserrat-500.ttf")
LB = Face(HERE + "/f/libre-baskerville-700.ttf")


def ring(cx, cy, ra, rb, wa, wb, ticks=16, wt=5.5):
    s = f'<circle cx="{n(cx)}" cy="{n(cy)}" r="{n(ra)}" fill="none" stroke="{G}" stroke-width="{n(wa)}"/>'
    s += f'<circle cx="{n(cx)}" cy="{n(cy)}" r="{n(rb)}" fill="none" stroke="{G}" stroke-width="{n(wb)}"/>'
    d = []
    for i in range(ticks):
        a = 2 * math.pi * i / ticks
        d.append(f"M{n(cx + rb * math.sin(a))} {n(cy - rb * math.cos(a))}L{n(cx + ra * math.sin(a))} {n(cy - ra * math.cos(a))}")
    s += f'<path d="{"".join(d)}" fill="none" stroke="{G}" stroke-width="{n(wt)}"/>'
    return s


def twoline(d, w_out=11.0, w_in=4.6, fill=C):
    """contour à double filet : un trait épais vert, recreusé au milieu par un trait crème"""
    return (f'<path d="{d}" fill="{fill}" stroke="{G}" stroke-width="{n(w_out)}" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="{C}" stroke-width="{n(w_in)}" stroke-linejoin="round"/>')


_uid = [0]


def inline(d, w_out=7.5, inset=9.0, w_in=3.0):
    """contour épais, puis un filet fin en retrait à l'intérieur de la forme"""
    _uid[0] += 1
    cid = "ff-c%d" % _uid[0]
    a, b = 2 * (inset + w_in / 2), 2 * (inset - w_in / 2)
    return (f'<clipPath id="{cid}"><path d="{d}"/></clipPath><path d="{d}" fill="{C}"/>'
            f'<g clip-path="url(#{cid})"><path d="{d}" fill="none" stroke="{G}" stroke-width="{n(a)}" stroke-linejoin="round"/>'
            f'<path d="{d}" fill="none" stroke="{C}" stroke-width="{n(b)}" stroke-linejoin="round"/></g>'
            f'<path d="{d}" fill="none" stroke="{G}" stroke-width="{n(w_out)}" stroke-linejoin="round"/>')


def emblem(cx, cy):
    """emblème détaillé, rayon extérieur 243 : fond de tonneau, douelles, bouteille, monogramme F & F"""
    s = f'<circle cx="{n(cx)}" cy="{n(cy)}" r="238.5" fill="{C}"/>' + ring(cx, cy, 238.5, 210.5, 9, 9)
    s += f'<circle cx="{n(cx)}" cy="{n(cy)}" r="190.5" fill="none" stroke="{G}" stroke-width="7"/>'
    # douelles, coupées au cercle intérieur
    st = [f"M{n(cx)} {n(cy - 190)}V{n(cy + 190)}"]
    for x0, c in ((53.7, 179.7), (109.1, 194.7)):
        for sg in (-1, 1):
            st.append(f"M{n(cx + sg * x0)} {n(cy - 190)}Q{n(cx + sg * c)} {n(cy)} {n(cx + sg * x0)} {n(cy + 190)}")
    s += (f'<clipPath id="ff-in"><circle cx="{n(cx)}" cy="{n(cy)}" r="187.5"/></clipPath>'
          f'<path d="{"".join(st)}" fill="none" stroke="{G}" stroke-width="5" clip-path="url(#ff-in)"/>')
    # bouteille (axes des filets) : col, épaules, corps à coins ronds, puis la bague du goulot
    X = lambda v: n(cx + v)
    Y = lambda v: n(cy + v)
    body = (f"M{X(-23.5)} {Y(-136)}V{Y(-100)}C{X(-23.5)} {Y(-70)} {X(-74)} {Y(-76)} {X(-74)} {Y(-44)}V{Y(139)}"
            f"Q{X(-74)} {Y(155)} {X(-58)} {Y(155)}H{X(58)}Q{X(74)} {Y(155)} {X(74)} {Y(139)}V{Y(-44)}"
            f"C{X(74)} {Y(-76)} {X(23.5)} {Y(-70)} {X(23.5)} {Y(-100)}V{Y(-136)}Z")
    cap = (f"M{X(-27.5)} {Y(-160)}H{X(27.5)}Q{X(31.5)} {Y(-160)} {X(31.5)} {Y(-156)}V{Y(-140)}Q{X(31.5)} {Y(-136)} {X(27.5)} {Y(-136)}"
           f"H{X(-27.5)}Q{X(-31.5)} {Y(-136)} {X(-31.5)} {Y(-140)}V{Y(-156)}Q{X(-31.5)} {Y(-160)} {X(-27.5)} {Y(-160)}Z")
    s += inline(body, 6, 7.5, 3) + inline(cap, 6, 7.5, 3)
    # monogramme : F en haut à gauche, F en bas à droite, & au milieu, par-dessus
    size = 198 * LB.upem / LB.cap
    sx = 0.86
    dl, bl = LB.run("F", size, 0, 0, sx=sx)
    wl = bl[2] - bl[0]
    d1, _ = LB.run("F", size, cx - 149 - bl[0], cy + 92, sx=sx)          # F de gauche : haut à cy-106
    d2, _ = LB.run("F", size, cx + 161 - wl - bl[0], cy + 124, sx=sx)    # F de droite : 32 plus bas
    s += inline(d1) + inline(d2)
    asz = 122 * LB.upem / LB.cap
    d3, _ = LB.centered("&", asz, cx + 12, cy + 83)
    s += inline(d3, 7, 7.5, 2.6)
    return s


def svg(w, h, body, bg=None, vb=None):
    vb = vb or f"0 0 {n(w)} {n(h)}"
    r = f'<rect width="100%" height="100%" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img" aria-label="Foudre &amp; Flacons">{r}{body}</svg>\n'


def wordmark(cx, y_base, cap_h, width):
    d, b = MB.fit("FOUDRE & FLACONS", cap_h, cx, y_base, width)
    return f'<path d="{d}" fill="{G}"/>', b


def tagline(cx, y_base, cap_h, width):
    d, b = MM.fit("LE JUSTE PRIX DES SPIRITUEUX", cap_h, cx, y_base, width)
    return f'<path d="{d}" fill="{G}"/>', b


def simple_mark(cx, cy, r):
    """marque simplifiée (rayon r) : anneau du tonneau et F&F pleins, lisible en petit"""
    k = r / 256.0
    s = f'<circle cx="{n(cx)}" cy="{n(cy)}" r="{n(238 * k)}" fill="{C}"/>' + ring(cx, cy, 238 * k, 207 * k, 18 * k, 11 * k, ticks=16, wt=9 * k)
    cap = 138 * k
    fs = cap * LB.upem / LB.cap
    fa = fs * 0.74
    _, bF = LB.run("F", fs, 0, 0, sx=0.9)
    _, bA = LB.run("&", fa, 0, 0)
    wF, wA, gap = bF[2] - bF[0], bA[2] - bA[0], 7 * k
    x = cx - (2 * wF + wA + 2 * gap) / 2
    base = cy + cap / 2
    d1, _ = LB.run("F", fs, x - bF[0], base, sx=0.9)
    d2, _ = LB.run("&", fa, x + wF + gap - bA[0], base - 5 * k)
    d3, _ = LB.run("F", fs, x + wF + gap + wA + gap - bF[0], base, sx=0.9)
    return s + f'<path d="{d1} {d2} {d3}" fill="{G}"/>'


def main():
    # 1. logo complet, cadré comme l'image d'origine (1024 x 1024)
    body = emblem(512, 447.5)
    wm, _ = wordmark(511.5, 782, 43.5, 657)
    tg, _ = tagline(512, 823.5, 18.5, 482)
    open(OUT + "/logo.svg", "w").write(svg(1024, 1024, body + wm + tg, vb="150 170 724 690"))
    open(OUT + "/logo-fond.svg", "w").write(svg(1024, 1024, body + wm + tg, bg=C))
    open(OUT + "/embleme.svg", "w").write(svg(0, 0, emblem(256, 256), vb="8 8 496 496"))
    # 2. marque simplifiée
    open(OUT + "/marque.svg", "w").write(svg(512, 512, simple_mark(256, 256, 256)))
    # 3. bandeau : marque + nom, sur une ligne
    m = simple_mark(80, 80, 80)
    d, b = MB.run("FOUDRE & FLACONS", 52 * MB.upem / MB.cap, 0, 0, track=2.0)
    d, b = MB.run("FOUDRE & FLACONS", 52 * MB.upem / MB.cap, 196 - b[0], 106, track=2.0)
    W = b[2] + 4
    open(OUT + "/bandeau.svg", "w").write(svg(W, 160, m + f'<path d="{d}" fill="{G}"/>'))
    # 4. icône d'écran d'accueil : carré crème plein, marque dans la zone sûre
    open(OUT + "/icone.svg", "w").write(svg(512, 512, simple_mark(256, 256, 236), bg=C))
    open(OUT + "/icone-masque.svg", "w").write(svg(512, 512, simple_mark(256, 256, 186), bg=C))
    print("bandeau", n(W), "x 160")
    for name, w in (("logo-fond", 1024), ("logo", 1448), ("embleme", 720), ("marque", 512), ("bandeau", 1000), ("icone", 512)):
        subprocess.run(["rsvg-convert", "-w", str(w), OUT + f"/{name}.svg", "-o", OUT + f"/{name}.png"], check=True)
    for w in (192, 180, 48, 32):
        subprocess.run(["rsvg-convert", "-w", str(w), OUT + "/icone.svg", "-o", OUT + f"/icone-{w}.png"], check=True)
    subprocess.run(["rsvg-convert", "-w", "512", OUT + "/icone-masque.svg", "-o", OUT + "/icone-masque-512.png"], check=True)
    for f in sorted(os.listdir(OUT)):
        print(f, os.path.getsize(OUT + "/" + f))


if __name__ == "__main__":
    main()
