"""Independent PPTX reader check. Run with python-pptx 1.0.2; arguments are file, expected title pairs."""
import sys
from zipfile import ZipFile
from pptx import Presentation

assert len(sys.argv) > 1 and len(sys.argv) % 2 == 1
images = []
for path, title in zip(sys.argv[1::2], sys.argv[2::2]):
    deck = Presentation(path)
    assert len(deck.slides) == 2
    assert next(shape for shape in deck.slides[0].shapes if shape.name == 'deck.title').text == title
    pictures = [shape for shape in deck.slides[1].shapes if shape.shape_type == 13]
    assert len(pictures) == 1 and pictures[0].image.size == (480, 480)
    images.append(pictures[0].image.blob)
    with ZipFile(path) as archive:
        assert archive.testzip() is None
        assert not any(b'TargetMode="External"' in archive.read(name) for name in archive.namelist() if name.endswith('.rels'))
    print(f'{path}: two slides, expected editable text, embedded image, valid ZIP, no external relationships')
assert all(image == images[0] for image in images)
