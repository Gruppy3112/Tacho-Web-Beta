# Tacho Web Beta 0.1.1
GPS startet beim Öffnen automatisch, sofern nicht bewusst pausiert wurde und der Browser Standortzugriff erlaubt.
Beim Wechsel in den Hintergrund wird die Positionsüberwachung beendet; bei Rückkehr wird sie neu registriert.
Ein Watchdog und ein begrenztes Wiederholungsintervall starten die Suche nach fehlenden frischen GPS-Daten neu.
Alte oder doppelte Koordinaten werden ignoriert. Messlücken werden nicht durch erfundene Werte ausgefüllt.
GPS und Statistik bleiben auf dem Gerät. Safari kann die Messung im Hintergrund und bei gesperrtem Bildschirm unterbrechen.
Tests: `node tests/engine.test.mjs`, `node tests/gps.test.mjs`.
