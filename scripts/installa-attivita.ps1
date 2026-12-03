# Registra l'attività pianificata che ogni giorno alle 17:50 copia il file dei ritardi in Drive.
# Se il PC era spento, l'attività parte appena possibile.
$azione = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\Users\zazzu\dev\bus-cg4\scripts\copia-ritardi.ps1"'
$quando = New-ScheduledTaskTrigger -Daily -At '17:50'
$opzioni = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
Register-ScheduledTask -TaskName 'Bus CG4 - copia ritardi' -Action $azione -Trigger $quando -Settings $opzioni -Description 'Copia ritardi-cg4.csv dal repo bus-cg4 in H:\Il mio Drive\cc\bus-cg4' -Force | Out-Null
Get-ScheduledTask -TaskName 'Bus CG4 - copia ritardi' | Select-Object TaskName, State
