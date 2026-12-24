extends Node3D
## Ring Catch, the same small game as start/index.html. Catch the beads with the ring.
## Mouse to move. + and - for size, X if you cross your eyes, F for flat.

const NEAR := 5.0                                             # the closest thing is 5 units from the camera

var dw := DoubleWide.new()
var ring: MeshInstance3D
var beads: Array[MeshInstance3D] = []
var words: Label3D
var score := 0
var lives := 3
var speed := 5.0

func _ready() -> void:
	var camera := Camera3D.new()
	camera.fov = 70.0
	camera.near = 0.3
	camera.far = 200.0
	camera.position.z = NEAR                                  # so the player lives at z = 0, and far away is minus z
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color("#2a4f5c")
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color("#a9d6dd")
	env.ambient_light_energy = 0.6
	env.fog_enabled = true                                    # distance fades, which helps the eyes read depth
	env.fog_light_color = Color("#2a4f5c")
	env.fog_density = 0.02
	camera.environment = env
	add_child(camera)
	var sun := DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-50, -30, 0)
	add_child(sun)

	var torus := TorusMesh.new()
	torus.inner_radius = 0.4
	torus.outer_radius = 0.62
	ring = _add(torus, Color("#8fe9f5"))
	ring.rotation.x = PI / 2.0
	for i in 7:
		var ball := SphereMesh.new()
		ball.radius = 0.2
		ball.height = 0.4
		beads.append(_add(ball, Color("#ffc94d")))
	for i in 16:                                              # posts down both sides, so there is a place to look into
		var post := BoxMesh.new()
		post.size = Vector3(0.12, 7.0, 0.12)
		_add(post, Color("#e4704f")).position = Vector3(-3.4 if i % 2 else 3.4, 0.0, -4.0 - 4.0 * floorf(i / 2.0))
	words = Label3D.new()                                     # words hang in the scene. A flat Label would tear the 3D
	words.position = Vector3(0.0, 2.9, 0.0)
	words.font_size = 96
	words.pixel_size = 0.0045
	add_child(words)

	dw.camera = camera
	dw.nearest = NEAR
	dw.page = Color("#14272e")
	add_child(dw)
	_reset()

func _add(mesh: Mesh, color: Color) -> MeshInstance3D:
	var paint := StandardMaterial3D.new()
	paint.albedo_color = color
	paint.roughness = 0.15
	paint.rim_enabled = true
	var thing := MeshInstance3D.new()
	thing.mesh = mesh
	thing.material_override = paint
	add_child(thing)
	return thing

func _reset() -> void:
	score = 0
	lives = 3
	speed = 5.0
	for i in beads.size():
		_send(beads[i], -34.0 - i * 5.0)

func _send(bead: MeshInstance3D, z: float) -> void:
	bead.position = Vector3(randf_range(-1.1, 1.1), randf_range(-2.3, 2.3), z)

func _process(delta: float) -> void:
	var size := get_viewport().get_visible_rect().size
	var mouse := (get_viewport().get_mouse_position() / size * 2.0 - Vector2.ONE).clamp(-Vector2.ONE, Vector2.ONE)
	ring.position = Vector3(mouse.x * 1.2, -mouse.y * 2.4, 0.0)
	speed += delta * 0.08
	for bead in beads:
		bead.position.z += speed * delta
		if bead.position.z < 0.0:
			continue                                          # it has not reached the player yet
		if Vector2(bead.position.x - ring.position.x, bead.position.y - ring.position.y).length() < 0.55:
			score += 1
		else:
			lives -= 1
		_send(bead, -35.0)
	if lives <= 0:
		_reset()
	words.text = "%d   %s" % [score, "●".repeat(lives)]

func _unhandled_key_input(event: InputEvent) -> void:
	if not event.pressed:
		return
	match event.keycode:
		KEY_EQUAL, KEY_KP_ADD: dw.step_mm = minf(dw.step_mm + 1.0, 90.0)
		KEY_MINUS, KEY_KP_SUBTRACT: dw.step_mm = maxf(dw.step_mm - 1.0, 25.0)
		KEY_X: dw.crossed = not dw.crossed
		KEY_F: dw.flat = not dw.flat
