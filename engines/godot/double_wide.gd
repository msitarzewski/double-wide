class_name DoubleWide
extends CanvasLayer
## Real 3D on an ordinary screen: two pictures side by side, one per eye. Godot 4.
## Add this node to your scene, set `camera` to your Camera3D and `nearest` to how far the closest thing is from it.
## Hang words in the scene as Label3D nodes, about `nearest` away. A flat Control over the picture would tear the 3D.

@export var camera: Camera3D
@export var nearest := 5.0                                    ## distance from the camera to the closest thing, in your units
@export_range(0.0, 1.4) var depth := 1.0
@export_range(25.0, 90.0) var step_mm := 50.0                 ## from one panel to the next. Relaxed eyes manage about 58 at most
@export_range(1.0, 25.0) var margin_mm := 6.8
@export var crossed := false                                  ## for people who cross their eyes instead
@export var flat := false                                     ## one ordinary picture, for people who cannot see it
@export var page := Color("0d1a17")

const FAR := 0.092     ## the farthest point sits 9.2% of a panel wider apart than the panels
const FOCUS := 1.5     ## the picture plane is 1.5 times as far as the nearest thing
const TALL := 1.95     ## panel height over panel width

var _boxes: Array[SubViewportContainer] = []
var _eyes: Array[Camera3D] = []

func _ready() -> void:
	process_priority = 1000                                   # after the game has moved its camera
	var back := ColorRect.new()
	back.color = page
	back.set_anchors_preset(Control.PRESET_FULL_RECT)
	back.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(back)
	for i in 2:
		var box := SubViewportContainer.new()
		box.stretch = true
		box.mouse_filter = Control.MOUSE_FILTER_IGNORE
		var view := SubViewport.new()                         # shares the scene's world with the main window
		view.msaa_3d = Viewport.MSAA_4X
		var eye := Camera3D.new()
		view.add_child(eye)
		box.add_child(view)
		add_child(box)
		eye.make_current()
		_boxes.append(box)
		_eyes.append(eye)
	get_viewport().disable_3d = true                          # the main window need not draw the scene a third time

func _process(_delta: float) -> void:
	if camera == null:
		return
	var size := get_viewport().get_visible_rect().size
	var px := DisplayServer.screen_get_dpi(get_window().current_screen) / 25.4 * size.x / float(get_window().size.x)
	var room := size.y - 16.0
	var w := room / TALL if flat else minf(step_mm * px, size.x / 2.0) - margin_mm * px
	var h := minf(room, w * TALL)
	var apart := 0.0 if flat else w + margin_mm * px * (2.0 if crossed else 1.0)
	var x0 := (size.x - apart - w) / 2.0
	for i in 2:
		var slot := 1 - i if crossed else i
		_boxes[i].visible = i == 0 or not flat
		_boxes[i].position = Vector2(roundf(x0 + slot * apart), roundf((size.y - h) / 2.0))
		_boxes[i].size = Vector2(roundf(w), roundf(h))
		_aim(_eyes[i], 0.0 if flat else i - 0.5, w / h)

## Point one eye. side runs from -0.5 (left) to 0.5 (right).
func _aim(eye: Camera3D, side: float, aspect: float) -> void:
	var up := tan(deg_to_rad(camera.fov) / 2.0)               # camera.fov is the vertical angle
	var plane := FOCUS * nearest
	var gap := FAR * depth * plane * 2.0 * up * aspect
	var o := side * gap
	eye.keep_aspect = Camera3D.KEEP_HEIGHT
	eye.set_frustum(2.0 * camera.near * up, Vector2(-o * camera.near / plane, 0.0), camera.near, camera.far)
	eye.global_transform = camera.global_transform.translated_local(Vector3(o, 0.0, 0.0))
	eye.cull_mask = camera.cull_mask
	eye.environment = camera.environment
	eye.attributes = camera.attributes

## How far a thing at this distance is shifted between the two pictures, as a share of a panel. Minus is in front of the screen.
func shift(distance: float) -> float:
	return FAR * depth * (1.0 - FOCUS * nearest / distance)
