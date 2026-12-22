"""Optional local Studio host bridge. File export is independent of this API."""
import os,sys,json,importlib.util
from pathlib import Path
from interchange import export, verify

def connection():
    entries=[os.getenv('RESOLVE_SCRIPT_API'),'/opt/resolve/Developer/Scripting',
             '/Library/Application Support/Blackmagic Design/DaVinci Resolve/Developer/Scripting',
             os.path.join(os.getenv('PROGRAMDATA','C:/ProgramData'),'Blackmagic Design/DaVinci Resolve/Support/Developer/Scripting')]
    for folder in filter(None,entries):
        module=Path(folder)/'Modules'/'DaVinciResolveScript.py'
        if module.is_file():
            spec=importlib.util.spec_from_file_location('DaVinciResolveScript',module)
            bridge=importlib.util.module_from_spec(spec)
            spec.loader.exec_module(bridge)
            app=bridge.scriptapp('Resolve')
            if app is None:raise RuntimeError('Resolve is not running or local scripting is unavailable')
            return app
    raise RuntimeError('Resolve scripting module not found. Use File > Import > Timeline with the OTIOZ bundle.')

def status():
    try:
        app=connection()
        project=app.GetProjectManager().GetCurrentProject()
        return dict(connected=True,version=app.GetVersionString(),project=project.GetName() if project else None)
    except Exception as exc:
        return dict(connected=False,reason=str(exc),fileExport=True)

def send(folder,expected,app=None):
    if not expected:raise ValueError('Pass --project with the exact open Resolve project name')
    path=folder/'Afterbuild.otio'
    if not (folder/'manifest.json').is_file():raise ValueError('Use a completed Afterbuild bundle directory')
    report=verify(path)
    app=app or connection()
    project=app.GetProjectManager().GetCurrentProject()
    if not project or project.GetName()!=expected:raise RuntimeError('Open project does not match --project')
    if float(project.GetSetting('timelineFrameRate'))!=report['fps']:raise RuntimeError('Project frame rate does not match the cut')
    title='Afterbuild '+folder.name
    for i in range(1,project.GetTimelineCount()+1):
        if project.GetTimelineByIndex(i).GetName()==title:
            raise RuntimeError('This cut has already been imported')
    timeline=project.GetMediaPool().ImportTimelineFromFile(str(path),{'timelineName':title,'importSourceClips':True})
    if not timeline:raise RuntimeError('Import failed. Try File > Import > Timeline using Afterbuild.otioz')
    return {'timeline':timeline.GetName(),'project':expected,'frames':report['frames']}

def serve(root,expected):
    from mcp.server.fastmcp import FastMCP
    mcp=FastMCP('Afterbuild')
    @mcp.tool()
    def resolve_status()->dict:
        """Read local Resolve scripting availability and selected project."""
        return status()
    @mcp.tool()
    def export_timeline(clean:bool=False)->dict:
        """Create OTIO and portable OTIOZ in the configured run without modifying Resolve."""
        return export(root,clean)
    @mcp.tool()
    def list_cuts()->list[str]:
        """List completed bundles under the configured film only."""
        return [m.parent.name for m in sorted((root/'output').glob('resolve-*/manifest.json'))]
    if expected:
        @mcp.tool()
        def import_timeline(bundle:str,project:str)->dict:
            """Import one generated timeline into the designated open project when requested."""
            if project!=expected or bundle not in list_cuts():raise ValueError('Unknown bundle or project')
            loc=(root/'output'/bundle).resolve()
            if loc.parent!=(root/'output').resolve():raise ValueError('Invalid bundle')
            return send(loc,expected)
    mcp.run(transport='stdio')

if __name__=='__main__':
    cmd=sys.argv[1]
    try:
        if cmd=='status':print(json.dumps(status(),ensure_ascii=False))
        elif cmd=='import':print(json.dumps(send(Path(sys.argv[2]).resolve(),sys.argv[3]),ensure_ascii=False))
        elif cmd=='mcp':serve(Path(sys.argv[2]).resolve(),sys.argv[3])
    except Exception as exc:
        print(exc,file=sys.stderr)
        sys.exit(1)
