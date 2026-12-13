"""Focused geometry and connection checks for this Rev A artwork only."""
from itertools import combinations
from pathlib import Path
from kiutils.board import Board
from shapely.geometry import Point, LineString, box
from shapely.ops import unary_union

PATH = Path(__file__).resolve().parent
board = Board().from_file(str(PATH / 'lc-match-lab.kicad_pcb'), encoding='utf-8')
expected = {'J1.1':'IN','J1.2':'GND','J2.1':'OUT','J2.2':'GND',
            'P1.1':'IN','P1.2':'GND','P2.1':'OUT','P2.2':'GND',
            'S1.1':'IN','S1.2':'OUT'}
outline = next(g for g in board.graphicItems if g.layer == 'Edge.Cuts')
edge = box(outline.start.X, outline.start.Y, outline.end.X, outline.end.Y)
assert abs(edge.area - 968) < 0.001
by_net = {}
holes = []
observed = {}
for part in board.footprints:
    name = part.graphicItems[0].text
    assert part.position.angle in (None, 0)
    for pad in part.pads:
        x = part.position.X + pad.position.X
        y = part.position.Y + pad.position.Y
        ref = name + '.' + str(pad.number)
        assert ref not in observed and pad.size.X == pad.size.Y == 2
        assert pad.drill.diameter == 1 and pad.shape in ('rect', 'circle')
        observed[ref] = pad.net.name
        holes.append(Point(x, y))
        copper = box(x-1, y-1, x+1, y+1) if pad.shape == 'rect' else Point(x, y).buffer(1)
        by_net.setdefault(pad.net.number, []).append(copper)
assert expected == observed
for track in board.traceItems:
    assert track.layer == 'F.Cu' and track.width == 0.8
    trace = LineString([(track.start.X, track.start.Y), (track.end.X, track.end.Y)])
    by_net[track.net].append(trace.buffer(track.width/2))
shapes = [unary_union(parts) for parts in by_net.values()]
assert all(s.geom_type == 'Polygon' and edge.contains(s) for s in shapes)
gap = min(a.distance(b) for a,b in combinations(shapes, 2))
margin = min(s.distance(edge.boundary) for s in shapes)
pitch = min(a.distance(b) for a,b in combinations(holes, 2))
assert gap >= 0.50 and margin >= 1 and pitch > 2.5
print(f'{len(holes)} pads, {len(shapes)} nets, copper gap {gap:.3f} mm, edge {margin:.3f} mm, drill pitch {pitch:.3f} mm')
