import sys,unittest,asyncio,tempfile,json
from pathlib import Path
from unittest.mock import Mock,patch
from contextlib import redirect_stdout
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'scripts'))
from interchange import validate_film,clip
from resolve import send
from mcp import ClientSession,StdioServerParameters
from mcp.client.stdio import stdio_client

class Timeline(unittest.TestCase):
    def test_timebase(self):
        f=dict(fps=24,duration=28,shots=[{'from':0,'frames':12},{'from':12,'frames':16}])
        validate_film(f)
        f['shots'][1]['from']=13
        with self.assertRaises(ValueError):validate_film(f)
    def test_direct_import(self):
        app=Mock()
        p=app.GetProjectManager.return_value.GetCurrentProject.return_value
        p.GetName.return_value='Playground';p.GetSetting.return_value='24'
        p.GetTimelineCount.return_value=0
        imp=p.GetMediaPool.return_value.ImportTimelineFromFile
        imp.return_value.GetName.return_value='New cut'
        with tempfile.TemporaryDirectory() as d,patch('resolve.verify',return_value={'fps':24,'frames':240}):
            root=Path(d);(root/'manifest.json').write_text('{}')
            with self.assertRaises(RuntimeError):send(root,'Wrong',app)
            imp.assert_not_called()
            self.assertEqual(send(root,'Playground',app)['frames'],240)
            imp.assert_called_once()
            p.GetTimelineCount.return_value=1
            p.GetTimelineByIndex.return_value.GetName.return_value='Afterbuild '+root.name
            with self.assertRaises(RuntimeError):send(root,'Playground',app)
    def test_mcp(self):
        async def smoke():
            with tempfile.TemporaryDirectory() as tmp:
                server=StdioServerParameters(command='node',args=[str(ROOT/'scripts/afterbuild.mjs'),'mcp',tmp],
                    env={'AFTERBUILD_PYTHON':sys.executable})
                async with stdio_client(server) as (r,w),ClientSession(r,w) as client:
                    await client.initialize()
                    self.assertEqual({x.name for x in (await client.list_tools()).tools},{'resolve_status','list_cuts','export_timeline'})
                    result=await client.call_tool('list_cuts',{})
                    self.assertFalse(result.isError)
        asyncio.run(asyncio.wait_for(smoke(),timeout=15))

if __name__=='__main__':unittest.main()
