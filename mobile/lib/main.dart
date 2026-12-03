import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:material_ui/material_ui.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import 'petmatch_api.dart';

void main() => runApp(const PetMatchApp());

class PetMatchApp extends StatelessWidget {
  const PetMatchApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'PetMatch & Care',
    theme: ThemeData(
      useMaterial3: true,
      colorSchemeSeed: const Color(0xffea580c),
    ),
    home: const OwnerHome(),
  );
}

class OwnerHome extends StatefulWidget {
  const OwnerHome({super.key});
  @override
  State<OwnerHome> createState() => _OwnerHomeState();
}

class _OwnerHomeState extends State<OwnerHome> {
  static const endpoint = String.fromEnvironment('PETMATCH_API_URL');
  final email = TextEditingController();
  final password = TextEditingController();
  final invite = TextEditingController();
  final reason = TextEditingController();
  final phone = TextEditingController();
  final message = TextEditingController();
  final cart = <String, int>{};
  PetMatchApi? api;
  JsonMap? portal;
  bool busy = false;
  bool activating = false;
  String error = '';
  String? patient;
  int tab = 0;
  DateTime date = DateTime.now();
  String service = 'Consulta general';
  List<String> times = [];
  String? time;
  Timer? refreshTimer;
  int slotRequest = 0;

  @override
  void initState() {
    super.initState();
    try {
      api = PetMatchApi(Uri.parse(endpoint), allowLocalHttp: kDebugMode);
    } on ArgumentError catch (failure) {
      error = failure.message.toString();
    } on FormatException {
      error = 'La URL de PetMatch no es válida.';
    }
    refreshTimer = Timer.periodic(const Duration(seconds: 20), (_) {
      if (portal != null && !busy) {
        refresh().catchError((Object failure) {
          if (failure is ApiFailure && failure.status == 401 && mounted) {
            setState(() {
              portal = null;
              error = failure.message;
            });
          }
        });
      }
    });
  }

  @override
  void dispose() {
    refreshTimer?.cancel();
    for (final controller in [
      email,
      password,
      invite,
      reason,
      phone,
      message,
    ]) {
      controller.dispose();
    }
    api?.close();
    super.dispose();
  }

  List<JsonMap> rows(String key) =>
      (portal?[key] as List? ?? []).cast<JsonMap>();
  List<JsonMap> scoped(String key) =>
      rows(key).where((row) => row['pet'] == patient).toList();
  String get dayKey => date.toIso8601String().substring(0, 10);

  Future<void> run(Future<void> Function() operation) async {
    if (api == null || busy) return;
    setState(() {
      busy = true;
      error = '';
    });
    try {
      await operation();
    } catch (failure) {
      if (!mounted) return;
      setState(() {
        error = failure is ApiFailure
            ? failure.message
            : 'No se pudo conectar o completar esta operación.';
        if (failure is ApiFailure && failure.status == 401) portal = null;
      });
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> refresh() async {
    final result = await api!.get('owner/portal');
    if (!mounted) return;
    setState(() {
      portal = result;
      if (!rows('pets').any((row) => row['id'] == patient)) {
        patient = rows('pets').firstOrNull?['id'] as String?;
      }
    });
  }

  Future<void> slots() async {
    final pet = patient;
    if (pet == null) return;
    final request = ++slotRequest;
    final query = Uri(
      queryParameters: {'pet': pet, 'date': dayKey, 'service': service},
    ).query;
    final result = await api!.get('owner/slots?$query');
    if (mounted && request == slotRequest) {
      setState(() {
        times = (result['times'] as List).cast<String>();
        if (!times.contains(time)) time = null;
      });
    }
  }

  Future<void> login() async {
    final raw = invite.text.trim();
    final token = RegExp(r'[0-9a-f]{64}$').stringMatch(raw) ?? '';
    final result = activating
        ? await api!.post('auth/accept-invite', {
            'token': token,
            'password': password.text,
          })
        : await api!.post('auth/login', {
            'email': email.text.trim(),
            'password': password.text,
          });
    password.clear();
    if ((result['user'] as JsonMap)['role'] != 'Propietario') {
      await api!.logout();
      throw ApiFailure('Inicia sesión con tu cuenta de propietario.', 403);
    }
    await refresh();
    await slots();
  }

  Future<void> appointment() async {
    try {
      await api!.post('owner/appointments', {
        'pet': patient,
        'date': dayKey,
        'service': service,
        'time': time,
        'reason': reason.text,
      });
      reason.clear();
      await refresh();
    } finally {
      await slots();
    }
  }

  Future<void> send() async {
    await api!.post('owner/messages', {'pet': patient, 'text': message.text});
    message.clear();
    await refresh();
  }

  Future<void> order() async {
    await api!.post('owner/orders', {
      'phone': phone.text,
      'items': cart.entries
          .where((entry) => entry.value > 0)
          .map((entry) => {'product': entry.key, 'quantity': entry.value})
          .toList(),
    });
    setState(cart.clear);
    await refresh();
  }

  Future<void> pay(String id) async {
    final result = await api!.post(
      'payments/checkout/${Uri.encodeComponent(id)}',
      {},
    );
    final url = Uri.parse(result['url'] as String);
    if (!await launchUrl(url, mode: LaunchMode.externalApplication)) {
      throw ApiFailure('No se pudo abrir Mercado Pago.', 422);
    }
  }

  Future<void> shareHistory() async {
    final bytes = await api!.history(patient!);
    if (!mounted) return;
    final render = context.findRenderObject();
    final rect = render is RenderBox
        ? render.localToGlobal(Offset.zero) & render.size
        : const Rect.fromLTWH(0, 0, 1, 1);
    await SharePlus.instance.share(
      ShareParams(
        files: [
          XFile.fromData(
            bytes,
            mimeType: 'application/pdf',
            name: 'historial-veterinario.pdf',
          ),
        ],
        fileNameOverrides: ['historial-veterinario.pdf'],
        sharePositionOrigin: rect,
      ),
    );
  }

  Widget field(
    String label,
    TextEditingController controller, {
    bool secret = false,
    TextInputType? keyboard,
  }) => Padding(
    padding: const EdgeInsets.only(bottom: 12),
    child: TextField(
      controller: controller,
      obscureText: secret,
      keyboardType: keyboard,
      decoration: InputDecoration(
        labelText: label,
        border: const OutlineInputBorder(),
      ),
    ),
  );

  Widget title(String text) => Padding(
    padding: const EdgeInsets.fromLTRB(0, 16, 0, 8),
    child: Text(text, style: Theme.of(context).textTheme.titleLarge),
  );

  Widget action(
    String text,
    Future<void> Function() task, {
    bool enabled = true,
  }) => FilledButton(
    onPressed: busy || !enabled || api == null ? null : () => run(task),
    child: Text(text),
  );

  Widget photo(String? src) {
    if (src?.startsWith('data:image/') == true) {
      try {
        return CircleAvatar(
          backgroundImage: MemoryImage(base64Decode(src!.split(',').last)),
        );
      } on FormatException {
        return const CircleAvatar(child: Icon(Icons.pets));
      }
    }
    final uri = src == null || src.isEmpty ? null : api?.base.resolve(src);
    return uri == null || (uri.scheme != 'https' && uri.host != api?.base.host)
        ? const CircleAvatar(child: Icon(Icons.pets))
        : CircleAvatar(backgroundImage: NetworkImage(uri.toString()));
  }

  @override
  Widget build(BuildContext context) {
    final ready = portal != null;
    return Scaffold(
      appBar: AppBar(
        title: const Text('PetMatch & Care'),
        actions: [
          if (ready)
            IconButton(
              tooltip: 'Actualizar',
              onPressed: busy ? null : () => run(refresh),
              icon: const Icon(Icons.refresh),
            ),
          if (ready)
            IconButton(
              tooltip: 'Cerrar sesión',
              onPressed: busy
                  ? null
                  : () => run(() async {
                      try {
                        await api!.logout();
                      } finally {
                        if (mounted) {
                          setState(() {
                            portal = null;
                            patient = null;
                            cart.clear();
                          });
                        }
                      }
                    }),
              icon: const Icon(Icons.logout),
            ),
        ],
      ),
      bottomNavigationBar: ready
          ? NavigationBar(
              selectedIndex: tab,
              onDestinationSelected: (value) {
                setState(() {
                  tab = value;
                  error = '';
                });
                if (value == 0) run(slots);
              },
              destinations: const [
                NavigationDestination(
                  icon: Icon(Icons.calendar_month),
                  label: 'Citas',
                ),
                NavigationDestination(
                  icon: Icon(Icons.folder_copy_outlined),
                  label: 'Historial',
                ),
                NavigationDestination(
                  icon: Icon(Icons.storefront),
                  label: 'Tienda',
                ),
                NavigationDestination(
                  icon: Icon(Icons.chat_bubble_outline),
                  label: 'Mensajes',
                ),
                NavigationDestination(
                  icon: Icon(Icons.shield_outlined),
                  label: 'Permisos',
                ),
              ],
            )
          : null,
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(18),
          children: [
            if (busy) const LinearProgressIndicator(),
            if (error.isNotEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Text(
                  error,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              ),
            if (!ready) ...[
              title(activating ? 'Activa tu acceso' : 'Portal del propietario'),
              if (activating)
                field('Enlace o código de invitación', invite)
              else
                field('Correo', email, keyboard: TextInputType.emailAddress),
              field('Contraseña', password, secret: true),
              action(
                activating ? 'Activar e ingresar' : 'Iniciar sesión',
                login,
              ),
              TextButton(
                onPressed: busy
                    ? null
                    : () => setState(() => activating = !activating),
                child: Text(
                  activating ? 'Ya tengo cuenta' : 'Tengo una invitación',
                ),
              ),
            ] else ...[
              title((portal!['clinic'] as JsonMap)['clinic'] as String),
              if (tab != 2 && patient != null)
                DropdownButtonFormField<String>(
                  key: ValueKey(patient),
                  initialValue: patient,
                  decoration: const InputDecoration(labelText: 'Mascota'),
                  items: rows('pets')
                      .map(
                        (row) => DropdownMenuItem(
                          value: row['id'] as String,
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              photo(row['photo'] as String?),
                              const SizedBox(width: 8),
                              Text(row['name'] as String),
                            ],
                          ),
                        ),
                      )
                      .toList(),
                  onChanged: (id) {
                    setState(() {
                      patient = id;
                      times = [];
                      time = null;
                    });
                    if (tab == 0) run(slots);
                  },
                ),
              if (tab != 2 && patient == null)
                const Text('Pide a la clínica que vincule tu mascota.'),
              if (tab == 0 && patient != null) ...appointments(),
              if (tab == 1 && patient != null) ...history(),
              if (tab == 2) ...store(),
              if (tab == 3 && patient != null) ...messages(),
              if (tab == 4 && patient != null) ...permissions(),
            ],
          ],
        ),
      ),
    );
  }

  List<Widget> appointments() => [
    title('Solicitar cita'),
    DropdownButtonFormField<String>(
      initialValue: service,
      decoration: const InputDecoration(labelText: 'Servicio'),
      items: (portal!['services'] as List)
          .cast<String>()
          .map((item) => DropdownMenuItem(value: item, child: Text(item)))
          .toList(),
      onChanged: (item) {
        setState(() {
          service = item!;
          times = [];
          time = null;
        });
        run(slots);
      },
    ),
    ListTile(
      contentPadding: EdgeInsets.zero,
      title: Text(dayKey),
      subtitle: const Text('Fecha solicitada'),
      trailing: const Icon(Icons.event),
      onTap: () async {
        final now = DateTime.now();
        final result = await showDatePicker(
          context: context,
          firstDate: now,
          lastDate: now.add(const Duration(days: 180)),
          initialDate: date,
        );
        if (result != null && mounted) {
          setState(() {
            date = result;
            times = [];
            time = null;
          });
          run(slots);
        }
      },
    ),
    DropdownButtonFormField<String>(
      key: ValueKey(times.join(',')),
      initialValue: time,
      decoration: const InputDecoration(labelText: 'Hora'),
      hint: Text(
        times.isEmpty ? 'Sin horarios disponibles' : 'Selecciona una hora',
      ),
      items: times
          .map((item) => DropdownMenuItem(value: item, child: Text(item)))
          .toList(),
      onChanged: (item) => setState(() => time = item),
    ),
    const SizedBox(height: 12),
    field('Motivo', reason),
    action('Solicitar cita', appointment, enabled: time != null),
    title('Mis citas'),
    for (final row in scoped('appointments'))
      Card(
        child: ListTile(
          title: Text(row['reason'] as String),
          subtitle: Text('${row['date']} · ${row['time']} · ${row['status']}'),
        ),
      ),
  ];

  List<Widget> history() => [
    title('Atenciones clínicas'),
    action('Compartir PDF', shareHistory),
    if (scoped('visits').isEmpty) const Text('Sin atenciones registradas.'),
    for (final row in scoped('visits'))
      Card(
        child: ListTile(
          title: Text('${row['reason']}'),
          subtitle: Text(
            '${row['date']} · ${row['origin'] ?? ''}\n${row['diagnosis'] ?? ''}\n${row['treatment'] ?? ''}',
          ),
        ),
      ),
    for (final row in scoped(
      'visits',
    ).where((visit) => visit['homeCheck'] != null))
      Card(
        child: ListTile(
          title: Text(row['homeCheck']['question'] as String),
          subtitle: Text(
            row['homeCheck']['answer'] as String? ?? 'Seguimiento pendiente',
          ),
          trailing: row['homeCheck']['answer'] == null
              ? TextButton(
                  onPressed: busy
                      ? null
                      : () => run(() => respondHomeCheck(row)),
                  child: const Text('Responder'),
                )
              : null,
        ),
      ),
    title('Vacunas'),
    if (scoped('vaccines').isEmpty) const Text('Sin vacunas registradas.'),
    for (final row in scoped('vaccines'))
      Card(
        child: ListTile(
          title: Text('${row['name']}'),
          subtitle: Text(
            '${row['date']} · Lote ${row['lot']} · Próxima dosis ${row['next'] ?? 'por definir'}',
          ),
        ),
      ),
    title('Presupuestos'),
    if (scoped('quotes').isEmpty) const Text('Sin presupuestos enviados.'),
    for (final quote in scoped('quotes'))
      Card(
        child: ListTile(
          title: Text(
            'S/ ${((quote['total'] as num) / 100).toStringAsFixed(2)} · ${quote['status']}',
          ),
          subtitle: Text(
            (quote['items'] as List)
                .cast<JsonMap>()
                .map((item) => '${item['quantity']} × ${item['description']}')
                .join('\n'),
          ),
          trailing: quote['status'] == 'Enviado'
              ? TextButton(
                  onPressed: busy
                      ? null
                      : () => run(() => respondToQuote(quote)),
                  child: const Text('Revisar'),
                )
              : null,
        ),
      ),
  ];

  Future<void> respondHomeCheck(JsonMap visit) async {
    String answer = '';
    final send = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Seguimiento en casa'),
        content: TextField(
          maxLength: 1800,
          maxLines: 4,
          onChanged: (value) => answer = value,
          decoration: const InputDecoration(
            labelText: 'Actualización para la clínica',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: const Text('Enviar'),
          ),
        ],
      ),
    );
    if (send != true || !mounted) return;
    await api!.post(
      'owner/visits/${Uri.encodeComponent(visit['id'] as String)}/home-response',
      {'answer': answer},
    );
    await refresh();
  }

  Future<void> respondToQuote(JsonMap quote) async {
    String note = '';
    final status = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Responder presupuesto'),
        content: TextField(
          maxLength: 1000,
          decoration: const InputDecoration(labelText: 'Comentario'),
          onChanged: (value) => note = value,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Cancelar'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, 'Rechazado'),
            child: const Text('Rechazar'),
          ),
          TextButton(
            onPressed: () =>
                Navigator.pop(dialogContext, 'Aclaración solicitada'),
            child: const Text('Pedir aclaración'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, 'Aprobado'),
            child: const Text('Aprobar'),
          ),
        ],
      ),
    );
    if (status == null || !mounted) return;
    await api!.post(
      'owner/quotes/${Uri.encodeComponent(quote['id'] as String)}',
      {'status': status, 'note': note},
    );
    await refresh();
  }

  List<Widget> store() => [
    title('Catálogo de la clínica'),
    for (final row in rows('products'))
      Card(
        child: ListTile(
          leading: photo((row['photo'] ?? row['image']) as String?),
          title: Text(row['name'] as String),
          subtitle: Text(
            'S/ ${(row['price'] as num).toStringAsFixed(2)} · ${row['stock']} en stock',
          ),
          trailing: DropdownButton<int>(
            value: (cart[row['id']] ?? 0)
                .clamp(0, (row['stock'] as int).clamp(0, 100))
                .toInt(),
            items: List.generate(
              (row['stock'] as int).clamp(0, 100).toInt() + 1,
              (n) => DropdownMenuItem(value: n, child: Text('$n')),
            ),
            onChanged: (n) =>
                setState(() => cart[row['id'] as String] = n ?? 0),
          ),
        ),
      ),
    const SizedBox(height: 12),
    field(
      'Teléfono para coordinar el retiro',
      phone,
      keyboard: TextInputType.phone,
    ),
    action('Registrar pedido', order, enabled: cart.values.any((n) => n > 0)),
    title('Mis pedidos'),
    for (final row in rows('orders'))
      Card(
        child: ListTile(
          title: Text(
            '${row['number']} · S/ ${(row['total'] as num).toStringAsFixed(2)}',
          ),
          subtitle: Text(row['status'] as String),
          trailing:
              row['status'] == 'Pendiente de pago' &&
                  portal?['payments'] == true
              ? TextButton(
                  onPressed: busy
                      ? null
                      : () => run(() => pay(row['id'] as String)),
                  child: const Text('Pagar'),
                )
              : null,
        ),
      ),
  ];

  Future<void> approve(JsonMap row) async {
    final selection = await showDialog<Set<String>>(
      context: context,
      builder: (dialogContext) {
        final checked = <String>{};
        return StatefulBuilder(
          builder: (context, setDialogState) => AlertDialog(
            title: const Text('Autorizar durante 7 días'),
            content: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final label in ['Atenciones', 'Vacunas'])
                  CheckboxListTile(
                    title: Text(label),
                    value: checked.contains(label),
                    onChanged: (value) => setDialogState(() {
                      if (value == true) {
                        checked.add(label);
                      } else {
                        checked.remove(label);
                      }
                    }),
                  ),
              ],
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.pop(dialogContext),
                child: const Text('Cancelar'),
              ),
              FilledButton(
                onPressed: checked.isEmpty
                    ? null
                    : () => Navigator.pop(dialogContext, checked),
                child: const Text('Autorizar'),
              ),
            ],
          ),
        );
      },
    );
    if (selection == null || !mounted) return;
    final until = DateTime.now()
        .add(const Duration(days: 7))
        .toIso8601String()
        .substring(0, 10);
    await api!.post(
      'owner/access/${Uri.encodeComponent(row['id'] as String)}',
      {'action': 'authorize', 'scope': selection.toList(), 'expires': until},
    );
    await refresh();
  }

  List<Widget> permissions() => [
    title('Permisos temporales'),
    if (scoped('access').isEmpty) const Text('No hay solicitudes de acceso.'),
    for (final row in scoped('access'))
      Card(
        child: ListTile(
          title: Text('${row['external']}'),
          subtitle: Text('${row['reason']}\n${row['status']}'),
          trailing: row['status'] == 'Pendiente de aprobación del dueño'
              ? TextButton(
                  onPressed: busy ? null : () => run(() => approve(row)),
                  child: const Text('Revisar'),
                )
              : row['status'] == 'Autorizado'
              ? TextButton(
                  onPressed: busy
                      ? null
                      : () => run(() async {
                          await api!.post(
                            'owner/access/${Uri.encodeComponent(row['id'] as String)}',
                            {'action': 'revoke'},
                          );
                          await refresh();
                        }),
                  child: const Text('Revocar'),
                )
              : null,
        ),
      ),
  ];

  List<Widget> messages() => [
    title('Conversación con la clínica'),
    for (final thread in scoped('conversations'))
      for (final row in (thread['messages'] as List).cast<JsonMap>())
        Card(
          child: ListTile(
            title: Text(row['sender'] == 'clinic' ? 'Clínica' : 'Tú'),
            subtitle: Text(row['text'] as String),
          ),
        ),
    const SizedBox(height: 12),
    field('Mensaje', message),
    action('Enviar mensaje', send),
  ];
}
