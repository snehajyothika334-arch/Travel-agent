param(
    [int]$Port = 3000
)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Prefix = "http://localhost:$Port/"

$MimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".htm"  = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".mjs"  = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".jpeg" = "image/jpeg"
    ".webp" = "image/webp"
    ".ico"  = "image/x-icon"
    ".woff2" = "font/woff2"
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)

try {
    $Listener.Start()
} catch {
    Write-Error "Failed to start HTTP listener on $Prefix. Error: $_"
    exit 1
}

Write-Host "TravelMart AI local server running at $Prefix"
Write-Host "Serving directory: $Root"
Write-Host "Press Ctrl+C to stop."

try {
    while ($Listener.IsListening) {
        $Context = $Listener.GetContext()
        $Request = $Context.Request
        $Response = $Context.Response

        $RawPath = $Request.Url.AbsolutePath
        if ($RawPath -eq "/") {
            $RawPath = "/index.html"
        }

        $RelativePath = [System.Uri]::UnescapeDataString($RawPath.TrimStart('/'))
        $SafePath = $RelativePath -replace '/', [System.IO.Path]::DirectorySeparatorChar
        $FullPath = [System.IO.Path]::GetFullPath((Join-Path $Root $SafePath))

        # Prevent path traversal outside root
        if (-not $FullPath.StartsWith([System.IO.Path]::GetFullPath($Root), [System.StringComparison]::OrdinalIgnoreCase)) {
            $Response.StatusCode = 403
            $Bytes = [System.Text.Encoding]::UTF8.GetBytes("403 Forbidden")
            $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
            $Response.Close()
            continue
        }

        if (-not (Test-Path -LiteralPath $FullPath -PathType Leaf)) {
            # Fallback to index.html for unknown routes without extension
            if (-not [System.IO.Path]::HasExtension($FullPath)) {
                $FullPath = Join-Path $Root "index.html"
            }
        }

        if (Test-Path -LiteralPath $FullPath -PathType Leaf) {
            $Ext = [System.IO.Path]::GetExtension($FullPath).ToLowerInvariant()
            if ($MimeTypes.ContainsKey($Ext)) {
                $Response.ContentType = $MimeTypes[$Ext]
            } else {
                $Response.ContentType = "application/octet-stream"
            }

            $Response.Headers.Add("Cache-Control", "no-cache")
            $FileBytes = [System.IO.File]::ReadAllBytes($FullPath)
            $Response.ContentLength64 = $FileBytes.Length
            $Response.StatusCode = 200
            $Response.OutputStream.Write($FileBytes, 0, $FileBytes.Length)
        } else {
            $Response.StatusCode = 404
            $Response.ContentType = "text/plain; charset=utf-8"
            $Bytes = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found")
            $Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
        }

        $Response.Close()
    }
} finally {
    if ($Listener.IsListening) {
        $Listener.Stop()
    }
    $Listener.Close()
}
