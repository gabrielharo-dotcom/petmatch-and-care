import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:petmatch_owner/main.dart';

void main() {
  testWidgets('The owner can switch from login to invite activation', (
    tester,
  ) async {
    await tester.pumpWidget(const PetMatchApp());
    expect(find.text('Portal del propietario'), findsOneWidget);
    await tester.tap(find.text('Tengo una invitación'));
    await tester.pump();
    expect(find.text('Activa tu acceso'), findsOneWidget);
    expect(find.text('Enlace o código de invitación'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
  });
}
