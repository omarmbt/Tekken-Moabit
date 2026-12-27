// Wer steuert einen Kämpfer? Jeder Controller liefert pro Schritt nur eine Zahl mit Eingabe-Bits.
// Später kommen hier Computergegner und Online-Spieler dazu, ohne die Kampflogik zu ändern.
export const humanController = input => ({ read: () => input.read() });
export const dummyController = () => ({ read: () => 0 });
