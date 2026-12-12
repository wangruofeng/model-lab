;(() => {
  const messages = EN_MESSAGES
  const prompt = EN_PROMPT
  let toggle
  const key = 'model-lab.language'
  const attributes = ['title','aria-label','aria-valuetext','aria-roledescription','alt','content']
  const originals = new WeakMap()
  let english = false
  try { english = localStorage.getItem(key) === 'en' } catch {}
  if (location.protocol === 'file:' && new URLSearchParams(location.search).has('lang'))
    english = new URLSearchParams(location.search).get('lang') === 'en'

  const phrases = new RegExp(Object.keys(messages).sort((a,b) => b.length-a.length)
    .map(s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'), 'g')
  function translate(value) {
    if (value === '1 个案例') return '1 case'
    if (Object.hasOwn(messages, value)) return messages[value]
    return value.replace(/第 (\d+) 页，共 (\d+) 页。/g,'Slide $1 of $2. ')
      .replace(/第 (\d+) 轮，约 /g,'Round $1, about ')
      .replace(/第 (\d+) 轮/g,'Round $1')
      .replace(/第\s*(\d+)\s*层设置/g,'Floor $1层设置')
      .replace(/第?\s*(\d+)\s*层(?!设置)/g,' Floor $1')
      .replace(/模拟揭晓　你选择了 ([AB]) 版/g,'Results · You picked $1')
      .replace(phrases, s => messages[s])
  }
  // Keep the latest scene-authored value, including changing labels and counters.
  function update(node, name = '') {
    // Parser mutations also include raw script/style text and incomplete prompts.
    const element = name ? node : node.parentElement
    if (!element || element.matches('script,style')) return
    if (element.id === 'lab-language') {
      if (!toggle && english && !name && node.data === 'EN') node.data = '中文'
      return
    }
    if (!toggle && element.matches('.prompt-text')) return
    const value = name ? node.getAttribute(name) : node.data
    if (!value) return
    const saved = originals.get(node) || {}
    const old = saved[name]
    if (old && value === old.en) {
      if (english) return
      delete saved[name]
    } else {
      if (!english || !/[\u3400-\u9fff。]/.test(value)) return
      const en = prompt && node.parentElement?.matches('.prompt-text') ? prompt : translate(value)
      if (en === value) return
      saved[name] = {zh:value, en}
      originals.set(node, saved)
    }
    const result = english ? saved[name].en : old.zh
    if (name) node.setAttribute(name, result)
    else node.data = result
  }
  function visit(node) {
    if (node.nodeType === 3) return update(node)
    if (node.nodeType !== 1 || node === toggle || node.matches('style,script')) return
    for (const name of attributes) if (node.hasAttribute(name)) update(node, name)
    node.childNodes.forEach(visit)
  }
  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') update(record.target, record.attributeName)
      else if (record.type === 'characterData') update(record.target)
      else record.addedNodes.forEach(visit)
    }
  })
  function render() {
    observer.disconnect()
    document.documentElement.lang = english ? 'en' : 'zh-CN'
    if (english) observer.observe(document.documentElement, {
      subtree:true, childList:true, characterData:true, attributeFilter:attributes
    })
    if (!toggle) return
    toggle.textContent = english ? '中文' : 'EN'
    toggle.lang = english ? 'zh-CN' : 'en'
    toggle.title = english ? '切换到中文' : 'Switch to English'
    toggle.setAttribute('aria-label', toggle.title)
    visit(document.documentElement)
    if (location.protocol === 'file:') {
      if (location.search.includes('lang=')) {
        const current = new URL(location.href)
        current.searchParams.set('lang', english ? 'en' : 'zh')
        try { history.replaceState(history.state, '', current) } catch {}
      }
      for (const link of document.querySelectorAll('nav a[data-model],a.case-home')) {
        const url = new URL(link.href)
        url.searchParams.set('lang', english ? 'en' : 'zh')
        link.href = url.href
      }
    }
  }
  // Start before the title or any scene markup can be painted.
  render()
  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.getElementById('lab-language')
    toggle.addEventListener('click', () => {
      english = !english
      try { localStorage.setItem(key, english ? 'en' : 'zh') } catch {}
      render()
    })
    render()
  }, {once:true})
  // History navigation can restore a page with an older language selection.
  window.addEventListener('pageshow', event => {
    if (!event.persisted || location.protocol === 'file:') return
    try { english = localStorage.getItem(key) === 'en' } catch { return }
    render()
  })
})()
