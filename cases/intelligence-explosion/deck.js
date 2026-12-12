(() => {
  const $ = selector => document.querySelector(selector)
  const slides = Array.from(document.querySelectorAll('.slides section'))
  const deck = $('#deck')
  const chapters = $('#chapters')
  const rate = $('#rate')
  const prev = $('#prev'), next = $('#next'), auto = $('#auto'), full = $('#fullscreen')
  const pageCount = slides.length
  const number = n => String(n).padStart(2, '0')
  let page = -1, playing = false, timer, choice = '', hideTimer
  const field = new Starfield($('#space'))
  const durations = [7, 13, 15, 14, 10, 13, 13, 10, 15, 10]

  $('#sun').innerHTML = Array.from({length:36}, (_, i) =>
    '<path d="M24 ' + (i % 2 ? 4 : 0) + ' V18" stroke-width="' + (i % 2 ? 1 : 1.7) + '" transform="rotate(' + (10*i) + ' 24 24)"/>').join('')
  $('#total').textContent = number(pageCount)

  function icon(button, id, label, key) {
    button.querySelector('use').setAttribute('href', '#'+id)
    button.setAttribute('aria-label', label)
    button.title = label + ' (' + key + ')'
  }

  const controls = slides.map((slide, index) => {
    const desc = number(index+1) + ' ' + slide.dataset.name
    slide.setAttribute('aria-label', desc)
    slide.setAttribute('aria-roledescription', '幻灯片')
    const seek = document.createElement('button')
    seek.title = desc
    seek.setAttribute('aria-label', '跳转到 ' + desc)
    seek.onclick = () => go(index)
    $('.timeline').append(seek)
    const item = document.createElement('button')
    const n = document.createElement('b')
    n.textContent = number(index+1)
    item.append(n, slide.dataset.name)
    item.onclick = () => { chapters.close(); go(index) }
    $('.entries').append(item)
    return { seek, item }
  })

  // 在隐藏标签页、调节滑块或打开总览时，给演讲者留出时间。
  function schedule() {
    clearTimeout(timer)
    const track = $('.timeline')
    track.classList.remove('running')
    if (!playing || document.hidden) return
    track.style.setProperty('--seconds', durations[page] + 's')
    track.classList.add('running')
    timer = setTimeout(() => {
      if (page === pageCount - 1) setPlaying(false)
      else go(page + 1, true)
    }, durations[page] * 1000)
  }
  function setPlaying(value) {
    playing = value
    auto.setAttribute('aria-pressed', String(playing))
    icon(auto, playing ? 'pause' : 'play', playing ? '暂停自动播放' : '自动播放', 'P')
    schedule()
  }
  function togglePlay() {
    if (!playing && page === pageCount-1) go(0)
    setPlaying(!playing)
  }

  function go(index, timed = false) {
    if (index < 0 || index >= pageCount) return
    if (!timed && playing) setPlaying(false)
    if (index === page) return
    const dir = page < 0 ? 0 : Math.sign(index - page)
    if (index === 7 || index === 0) choice = ''
    $('#verdict').textContent = choice ? '模拟揭晓　你选择了 ' + choice + ' 版' : '模拟揭晓'
    $('#lesson').textContent = choice === 'A'
      ? '你选的 A 版保留了难题。假如只按训练速度选拔，它在第一轮就会出局，后面的模型也失去了向它学习的机会。'
      : '如果只奖励速度，下一代就有理由继续删题。让独立评审保留一套新题，才能看出它究竟学会了什么。'
    const active = slides[index]
    if (slides[page]?.contains(document.activeElement)) next.focus({preventScroll:true})
    page = index
    slides.forEach((slide, i) => {
      slide.classList.toggle('active', i === index)
      slide.inert = i !== index
      controls[i].seek.classList.toggle('past', i < index)
      for (const button of Object.values(controls[i])) button.setAttribute('aria-current', String(i === index))
    })
    for (const img of document.querySelectorAll('.backdrops img')) img.classList.toggle('lit', img.id === active.dataset.art)
    $('#current').textContent = number(index+1)
    prev.disabled = index === 0
    const last = page === pageCount-1
    icon(next, last ? 'restart' : 'arrow', last ? '从头演示' : '下一页', last ? 'Home' : '→')
    $('#announce').textContent = '第 ' + (index+1) + ' 页，共 ' + pageCount + ' 页。' + active.dataset.name
    field.show(index, dir)
    schedule()
  }

  function overview() {
    setPlaying(false)
    chapters.showModal()
    controls[page].item.focus()
  }
  function updateScreen() {
    const showing = document.fullscreenElement || deck.classList.contains('theater')
    icon(full, showing ? 'collapse' : 'expand', showing ? '退出全屏' : '全屏演示', 'F')
    wake()
    field.resize()
  }
  function wake() {
    clearTimeout(hideTimer)
    deck.classList.remove('quiet')
    if (document.fullscreenElement || deck.classList.contains('theater')) {
      hideTimer = setTimeout(() => deck.classList.add('quiet'), 2500)
    }
  }
  async function toggleScreen() {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (deck.classList.contains('theater')) deck.classList.remove('theater')
    else {
      // 无原生全屏 API 的移动浏览器仍可隐藏案例工具栏。
      try { await deck.requestFullscreen() }
      catch { deck.classList.add('theater') }
    }
    updateScreen()
  }

  prev.onclick = () => go(page-1)
  next.onclick = () => go((page+1)%pageCount)
  auto.onclick = togglePlay
  full.onclick = toggleScreen
  $('#overview').onclick = overview
  chapters.querySelector('button').onclick = () => chapters.close()
  chapters.onclick = e => { if (e.target === chapters) chapters.close() }
  document.addEventListener('fullscreenchange', updateScreen)
  for (const event of ['pointermove','pointerdown','keydown','focusin']) document.addEventListener(event, wake)
  document.addEventListener('visibilitychange', schedule)
  document.querySelectorAll('[data-choice]').forEach(button => {
    button.onclick = () => { choice = button.dataset.choice; go(8) }
  })

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return
    const key = e.key.toLowerCase()
    if (chapters.open) {
      if (key === 'g') chapters.close()
      return
    }
    if (key === 'escape' && deck.classList.contains('theater')) { toggleScreen(); return }
    if (e.target === rate && /^(arrow|home|end|page)/.test(key)) return
    if (key === ' ' && e.target.closest('button,a,input')) return
    if (['arrowright','arrowdown','pagedown',' '].includes(key)) go(page+1)
    else if (['arrowleft','arrowup','pageup'].includes(key)) go(page-1)
    else if (key === 'home') go(0)
    else if (key === 'end') go(pageCount-1)
    else if (key === 'p') togglePlay()
    else if (key === 'm') $('.case-audio')?.click()
    else if (key === 'f') toggleScreen()
    else if (key === 'g') overview()
    else return
    e.preventDefault()
  })

  let touch
  deck.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 && !e.target.closest('button,a,dialog,input,label,.controls') ? e.touches[0] : null
  }, {passive:true})
  deck.addEventListener('touchend', e => {
    if (!touch || chapters.open) return
    const dx = e.changedTouches[0].clientX-touch.clientX, dy = e.changedTouches[0].clientY-touch.clientY
    touch = null
    if (Math.max(Math.abs(dx),Math.abs(dy)) > 45) go(page-Math.sign(Math.abs(dx)>Math.abs(dy) ? dx : dy))
  }, {passive:true})
  let distance = 0, lastWheel = 0, lastTurn = -1000
  deck.addEventListener('wheel', e => {
    if (chapters.open || e.ctrlKey || e.target === rate) return
    const t = performance.now()
    if (t-lastWheel > 180) distance = 0
    lastWheel = t
    if (t-lastTurn < 800) return
    distance += (Math.abs(e.deltaX)>Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 32 : 1)
    if (Math.abs(distance) >= 55) {
      go(page+Math.sign(distance))
      lastTurn = t
      distance = 0
    }
  }, {passive:true})

  // 十轮等比数列。折线及数字都从同一批未取整的天数计算。
  for (let day=0; day<=30; day+=10) {
    const y = 312-day*9.4
    $('#axes').innerHTML += '<path d="M44 '+y+' H565" stroke="#f5d29540" stroke-dasharray="3 5"/><text text-anchor="end" x="31" y="'+(y+5)+'">'+day+'</text>'
  }
  function calculate() {
    const pct = Number(rate.value)
    const days = Array.from({length:10}, (_, i) => 30 * (1 - pct/100)**i)
    const last = days[9]
    const [duration,unit] = last >= 1 ? [+last.toFixed(2),'天'] : last >= 1/12 ? [+((last*24).toFixed(1)),'小时'] : [Math.round(last*1440),'分钟']
    $('#duration').value = duration
    $('#unit').textContent = unit
    $('#sum').textContent = +days.reduce((a,b)=>a+b).toFixed(2) + ' 天'
    $('#percent').value = pct + '%'
    rate.setAttribute('aria-valuetext',pct+'%')
    rate.style.setProperty('--value',pct/Number(rate.max)*100+'%')
    const points = days.map((d,i) => [44+i*521/9,312-d*9.4])
    const path = 'M' + points.map(p=>p.join(' ')).join(' L')
    $('#curve').setAttribute('d',path)
    $('#area').setAttribute('d',path+' V312 H44Z')
    $('#dots').innerHTML = points.map(([x,y],i) =>
      '<circle cx="'+x+'" cy="'+y+'" r="'+(i===9?7:4.5)+'" fill="#ffe1a7" stroke="#805524" stroke-width="1.5"><title>第 '+(i+1)+' 轮，约 '+Number(days[i].toPrecision(3))+' 天</title></circle>').join('')
  }
  rate.oninput = () => { setPlaying(false); calculate() }
  rate.onpointerdown = () => setPlaying(false)
  document.querySelectorAll('.cells').forEach((grid, index) => {
    grid.setAttribute('aria-hidden','true')
    grid.innerHTML = Array.from({length:100}, (_, i) =>
      '<i class="'+(i < (index ? 61 : 92) ? 'pass' : '')+'" style="--cell:'+i+'"></i>').join('')
  })
  calculate()
  go(0)
})()
