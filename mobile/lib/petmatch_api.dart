import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

typedef JsonMap = Map<String, dynamic>;

class ApiFailure implements Exception {
  final String message;
  final int status;
  ApiFailure(this.message, this.status);
  @override
  String toString() => message;
}

class PetMatchApi {
  final Uri base;
  final HttpClient _client = HttpClient()
    ..connectionTimeout = const Duration(seconds: 12);
  Cookie? _session;

  PetMatchApi(this.base, {bool allowLocalHttp = false}) {
    final local = ['127.0.0.1', 'localhost', '10.0.2.2'].contains(base.host);
    if (base.host.isEmpty ||
        base.userInfo.isNotEmpty ||
        (base.scheme != 'https' &&
            !(allowLocalHttp && local && base.scheme == 'http'))) {
      throw ArgumentError(
        'Configura PETMATCH_API_URL con la dirección HTTPS de PetMatch.',
      );
    }
  }

  Future<JsonMap> get(String path) async =>
      jsonDecode(utf8.decode(await _request(path))) as JsonMap;
  Future<JsonMap> post(String path, JsonMap data) async {
    final bytes = await _request(path, data);
    return bytes.isEmpty ? {} : jsonDecode(utf8.decode(bytes)) as JsonMap;
  }

  Future<Uint8List> history(String patient) =>
      _request('owner/history/${Uri.encodeComponent(patient)}/pdf');

  Future<Uint8List> _request(String path, [JsonMap? data]) async {
    final url = base.resolve('/api/$path');
    final request = await _client.openUrl(data == null ? 'GET' : 'POST', url);
    request.followRedirects = false;
    if (_session != null) request.cookies.add(_session!);
    if (data != null) {
      request.headers.contentType = ContentType.json;
      request.write(jsonEncode(data));
    }
    final response = await request.close().timeout(const Duration(seconds: 20));
    final bytes = BytesBuilder(copy: false);
    await for (final chunk in response.timeout(const Duration(seconds: 20))) {
      bytes.add(chunk);
    }
    final payload = bytes.takeBytes();
    if (response.statusCode == 401) _session = null;
    if (response.statusCode >= 300) {
      String message = 'No se pudo completar la operación.';
      try {
        final error = jsonDecode(utf8.decode(payload)) as JsonMap;
        message = error['error'] as String? ?? message;
      } on FormatException {
        /* An upstream proxy may return HTML. */
      }
      throw ApiFailure(message, response.statusCode);
    }
    for (final cookie in response.cookies) {
      if (cookie.name == 'pm_sid') {
        _session = cookie.value.isEmpty ? null : cookie;
      }
    }
    return payload;
  }

  Future<void> logout() async {
    try {
      await post('auth/logout', {});
    } finally {
      _session = null;
    }
  }

  void close() => _client.close(force: true);
}
