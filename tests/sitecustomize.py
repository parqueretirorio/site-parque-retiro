# Carregado automaticamente quando se roda com PYTHONPATH=tests (veja tests/rodar_todos.sh).
# Desde 04/12/2026 o padrão da área restrita no computador é o menu lateral; os testes antigos usam as caixas de ferramentas,
# então cada contexto de navegador nasce com a escolha "caixas". Quem testa o padrão novo define PR_MENU_PADRAO=1 antes.
import os
try:
    from playwright.async_api import Browser
    _nc = Browser.new_context
    async def new_context(self, *a, **k):
        ctx = await _nc(self, *a, **k)
        if not os.environ.get('PR_MENU_PADRAO'):
            await ctx.add_init_script("try{if(!localStorage.getItem('pr_visual_menu'))localStorage.setItem('pr_visual_menu','caixas')}catch(e){}")
        return ctx
    Browser.new_context = new_context
    _np = Browser.new_page
    async def new_page(self, *a, **k):
        pg = await _np(self, *a, **k)
        if not os.environ.get('PR_MENU_PADRAO'):
            await pg.context.add_init_script("try{if(!localStorage.getItem('pr_visual_menu'))localStorage.setItem('pr_visual_menu','caixas')}catch(e){}")
        return pg
    Browser.new_page = new_page
except Exception:
    pass
