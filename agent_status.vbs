' Open the mk agent's status page (http://127.0.0.1:47613) in the browser, starting
' the agent first if it isn't running. The page shows whether this PC is connected
' to printop and the jobs it ran, and is where the PC's code from printop is pasted.
' A desktop shortcut to this file is handy. start_agent.vbs (Startup folder) starts
' the agent without opening the page.
Set fso = CreateObject("Scripting.FileSystemObject")
dir = fso.GetParentFolderName(WScript.ScriptFullName)
node = dir & "\nester\node.exe"
If Not fso.FileExists(node) Then node = "node"
CreateObject("WScript.Shell").Run """" & node & """ """ & dir & "\agent\agent.js"" --open", 0, False
