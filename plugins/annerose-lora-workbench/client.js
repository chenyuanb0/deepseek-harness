/**
 * Browser half of the Annerose LoRA workbench.
 *
 * The page follows the image workbench's layout: a tab row (gallery, board,
 * ideas, favorites), a left record list, a large canvas in the middle, and a
 * prompt panel on the right. Records come from this package's Host half
 * (`/annerose-gallery/items`); each record's image bytes from
 * `/annerose-gallery/image?id=…`, because the browser cannot open `file:` URLs.
 * Favorites, filters and the open tab live in this browser's `localStorage`;
 * the table itself is re-read on every open.
 */
window.__ModuleLoader__.load({
  id: '@dsh-local/view-e175104a-dea8-4a4a-a4d5-f6887820fd36',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState } = React

    /** Main-panel key and sidebar entry id. */
    const PANEL_ID = 'annerose-gallery'
    /** Host route prefix owned by this package. */
    const ROUTE = '/annerose-gallery'
    /** Client locale namespace. */
    const NS = 'anneroseGallery'
    /** Local record of this feature's favorites, filters and open tab. */
    const STORAGE_KEY = 'annerose-workbench.preferences.v3'
    /** Ratings the records carry, in the order the filter shows them. */
    const RATING_VALUES = ['sensitive', 'questionable', 'explicit']

    /**
     * A reading aid, not a prompt transformation: common booru tags rendered
     * in Chinese for the person looking at the table. Unknown tags stay as-is.
     */
    const TAG_ZH = {
      '1girl': '一个女孩', '1boy': '一个男孩', '2girls': '两个女孩', 'solo': '单人',
      'multiple_boys': '多名男性', 'male_focus': '男性主体', 'girl': '女孩', 'boy': '男孩',
      'masterpiece': '杰作', 'best_quality': '最佳质量', 'amazing_quality': '极佳质量',
      'high_quality': '高质量', 'absurdres': '超高分辨率', 'long_hair': '长发',
      'short_hair': '短发', 'black_hair': '黑发', 'brown_hair': '棕发',
      'blonde_hair': '金发', 'white_hair': '白发', 'silver_hair': '银发',
      'blue_hair': '蓝发', 'red_hair': '红发', 'purple_hair': '紫发',
      'yellow_eyes': '黄瞳', 'blue_eyes': '蓝瞳', 'red_eyes': '红瞳',
      'green_eyes': '绿瞳', 'purple_eyes': '紫瞳', 'black_eyes': '黑瞳',
      'pointy_ears': '尖耳', 'elf': '精灵', 'horns': '角', 'tail': '尾巴',
      'breasts': '胸部', 'large_breasts': '大胸', 'huge_breasts': '巨乳',
      'medium_breasts': '中等胸', 'small_breasts': '小胸', 'cleavage': '乳沟',
      'navel': '肚脐', 'collarbone': '锁骨', 'thighs': '大腿', 'thick_thighs': '粗大腿',
      'ass': '臀部', 'large_ass': '大臀', 'pussy': '女阴', 'penis': '阴茎',
      'testicles': '睾丸', 'cum': '精液', 'cum_on_body': '身体上的精液',
      'cum_on_breasts': '胸上的精液', 'paizuri': '乳交', 'fellatio': '口交',
      'sex': '性交', 'pov': '第一人称视角', 'hetero': '异性', 'yuri': '百合',
      'bra': '胸罩', 'black_bra': '黑色胸罩', 'panties': '内裤',
      'black_panties': '黑色内裤', 'lingerie': '内衣', 'underwear': '内衣',
      'underwear_only': '只穿内衣', 'garter_belt': '吊袜带', 'black_garter_belt': '黑色吊袜带',
      'thighhighs': '大腿袜', 'black_thighhighs': '黑色大腿袜', 'stockings': '丝袜',
      'pantyhose': '连裤袜', 'bikini': '比基尼', 'swimsuit': '泳装',
      'dress': '连衣裙', 'skirt': '裙子', 'shirt': '衬衫', 'uniform': '制服',
      'school_uniform': '校服', 'serafuku': '水手服', 'kimono': '和服',
      'hoodie': '连帽衫', 'jacket': '夹克', 'gloves': '手套', 'boots': '靴子',
      'high_heels': '高跟鞋', 'jewelry': '首饰', 'earrings': '耳环',
      'necklace': '项链', 'choker': '颈环', 'ribbon': '缎带', 'bow': '蝴蝶结',
      'hair_ornament': '发饰', 'hairband': '发带', 'hat': '帽子', 'glasses': '眼镜',
      'smile': '微笑', 'grin': '咧嘴笑', 'blush': '脸红', 'expressionless': '无表情',
      'serious': '严肃', 'angry': '生气', 'sad': '悲伤', 'surprised': '惊讶',
      'smug': '得意', 'seductive': '诱惑', 'looking_at_viewer': '看向观者',
      'looking_back': '回头看', 'looking_down': '向下看', 'looking_up': '向上看',
      'eye_contact': '对视', 'closed_eyes': '闭眼', 'half-closed_eyes': '半闭眼',
      'open_mouth': '张嘴', 'parted_lips': '微启嘴唇', 'tongue': '舌头',
      'sweat': '汗', 'sweatdrop': '汗滴', 'tears': '眼泪',
      'sitting': '坐姿', 'standing': '站姿', 'kneeling': '跪姿', 'lying': '躺姿',
      'on_back': '仰卧', 'on_stomach': '俯卧', 'on_bed': '在床上',
      'on_side': '侧卧', 'all_fours': '四肢着地', 'squatting': '蹲姿',
      'crossed_legs': '翘腿', 'spread_legs': '张开双腿', 'legs_up': '抬腿',
      'arms_up': '举手', 'arms_behind_back': '双手背后', 'hand_on_hip': '手插腰',
      'hand_on_own_chest': '手放胸口', 'hand_up': '抬手', 'hair_flip': '拨发',
      'bed': '床', 'bedroom': '卧室', 'indoors': '室内', 'outdoors': '室外',
      'room': '房间', 'window': '窗户', 'curtains': '窗帘', 'carpet': '地毯',
      'wooden_floor': '木地板', 'lamp': '灯', 'table': '桌子', 'chair': '椅子',
      'sofa': '沙发', 'bathroom': '浴室', 'beach': '海滩', 'ocean': '海洋',
      'sky': '天空', 'forest': '森林', 'garden': '花园', 'city': '城市',
      'night': '夜晚', 'day': '白天', 'sunset': '日落', 'sunlight': '阳光',
      'backlighting': '逆光', 'soft_lighting': '柔光', 'cinematic_lighting': '电影光',
      'depth_of_field': '景深', 'blurry_background': '背景虚化', 'from_above': '俯视',
      'from_below': '仰视', 'from_side': '侧视', 'from_behind': '背视',
      'full_body': '全身', 'upper_body': '上半身', 'cowboy_shot': '七分身',
      'close-up': '特写', 'portrait': '肖像', 'wide_shot': '广角',
      'watermark': '水印', 'signature': '签名', 'text': '文字', 'censored': '打码',
      'uncensored': '无码', 'mosaic_censoring': '马赛克', 'patreon_username': 'Patreon 用户名',
      'commission': '委托', 'illustration': '插画', 'sketch': '草图',
      'monochrome': '单色', 'greyscale': '灰度', 'color': '彩色',
      'wet': '湿润', 'wet_clothes': '湿衣', 'wet_skin': '湿润皮肤',
      'oiled_skin': '油亮皮肤', 'shiny_skin': '光泽皮肤', 'sweat_on_skin': '皮肤上的汗',
      'head_tilt': '歪头', 'head_rest': '托腮', 'hand_on_face': '手抚脸',
      'pillow': '枕头', 'blanket': '毯子', 'sheets': '床单', 'mirror': '镜子',
    }

    /**
     * Render a tag prompt in Chinese for reading only; the prompt sent to the
     * model is never changed by this.
     * @param text - the English tag prompt.
     * @returns a Chinese gloss, unknown tags left as plain words.
     */
    function translatePrompt(text) {
      if (typeof text !== 'string' || text.trim() === '') return ''
      return text.split(',')
        .map((raw) => {
          const cleaned = raw.trim().replace(/^\(+/, '').replace(/\)+$/, '')
          const tag = cleaned.split(':')[0].trim().toLowerCase()
          if (tag === '') return ''
          return TAG_ZH[tag] ?? tag.replace(/_/gu, ' ')
        })
        .filter(part => part !== '')
        .join('，')
    }

    /**
     * Chinese scene words mapped to tags, so a plain-language script line can
     * become a usable prompt without leaving the page.
     */
    const SCENE_ZH = {
      '海边': 'beach, ocean', '沙滩': 'beach',
      '夜晚': 'night', '深夜': 'night', '白天': 'day', '清晨': 'morning',
      '黄昏': 'sunset', '日落': 'sunset', '阳光': 'sunlight', '阴天': 'cloudy',
      '室内': 'indoors', '室外': 'outdoors', '卧室': 'bedroom', '客厅': 'living_room',
      '浴室': 'bathroom', '厨房': 'kitchen', '教室': 'classroom', '办公室': 'office',
      '床': 'bed', '窗': 'window', '沙发': 'sofa', '镜子': 'mirror', '浴缸': 'bathtub',
      '森林': 'forest', '花园': 'garden', '街道': 'street', '城市': 'city',
      '雨中': 'rain', '下雨': 'rain', '雪': 'snow', '雾': 'fog',
      '微笑': 'smile', '笑': 'smile', '脸红': 'blush', '害羞': 'blush',
      '生气': 'angry', '悲伤': 'sad', '惊讶': 'surprised', '无表情': 'expressionless',
      '回眸': 'looking_back', '回头看': 'looking_back', '看镜头': 'looking_at_viewer',
      '闭眼': 'closed_eyes', '低头': 'looking_down', '抬头': 'looking_up',
      '站': 'standing', '坐着': 'sitting', '坐': 'sitting', '躺': 'lying',
      '趴': 'on_stomach', '跪': 'kneeling', '蹲': 'squatting',
      '拥抱': 'hug', '接吻': 'kiss', '牵手': 'holding_hands',
      '长发': 'long_hair', '短发': 'short_hair', '马尾': 'ponytail',
      '裙': 'skirt', '连衣裙': 'dress', '比基尼': 'bikini', '泳装': 'swimsuit',
      '内衣': 'underwear', '胸罩': 'bra', '内裤': 'panties', '丝袜': 'stockings',
      '吊袜带': 'garter_belt', '高跟鞋': 'high_heels', '校服': 'school_uniform',
      '特写': 'close-up', '全身': 'full_body', '半身': 'upper_body',
      '背影': 'from_behind', '侧脸': 'profile', '俯视': 'from_above', '仰视': 'from_below',
      '泳池': 'pool', '阳台': 'balcony', '电梯': 'elevator', '车内': 'car_interior',
      '酒店房间': 'hotel_room', '图书馆': 'library', '雪地': 'snow', '夜景': 'night',
      '旗袍': 'cheongsam', '睡衣': 'pajamas',
      '短裙': 'short_skirt', '束腰': 'corset', '项圈': 'collar',
      '脱衣': 'undressing', '抚摸': 'caressing', '自缚': 'self_bondage',
      '露出': 'exhibitionism', '跨坐': 'straddling', '背对': 'facing_away', '趴跪': 'all_fours',
      '冷漠': 'cold_expression', '疲惫': 'tired', '兴奋': 'excited', '渴望': 'desire',
      '戏谑': 'teasing', '第一人称': 'pov', '广角': 'wide_shot', '浅景深': 'depth_of_field',
      '黑色蕾丝内衣': 'black_lace_lingerie',
    }

    /** Keyword palette for the script generator. */
    const STORY_KEYWORD_GROUPS = [
      {
        id: 'scene',
        label: '场景',
        words: ['卧室', '浴室', '海边', '办公室', '教室', '酒吧', '温泉', '厨房', '图书馆', '泳池', '阳台', '电梯', '车内', '酒店房间', '森林', '雪地', '雨中', '夜景'],
      },
      {
        id: 'outfit',
        label: '服装',
        words: ['内衣', '比基尼', '女仆装', '丝袜', '吊带裙', '浴巾', '校服', '和服', '旗袍', '睡衣', '黑色蕾丝内衣', '白衬衫', '短裙', '泳装', '束腰', '高跟鞋', '猫耳', '项圈'],
      },
      {
        id: 'act',
        label: '行为',
        words: ['自慰', '口交', '乳交', '骑乘', '后入', '足交', '颜射', '舔阴', '接吻', '拥抱', '抚摸', '脱衣', '自缚', '束缚', '露出', '跨坐', '背对', '趴跪'],
      },
      {
        id: 'mood',
        label: '情绪',
        words: ['羞耻', '挑逗', '沉醉', '强势', '害羞', '冷漠', '疲惫', '兴奋', '渴望', '戏谑'],
      },
      {
        id: 'camera',
        label: '镜头',
        words: ['特写', '全身', '半身', '俯视', '仰视', '背影', '侧脸', '第一人称', '广角', '浅景深'],
      },
    ]

    /** Groups whose chosen words repeat in every shot to keep the look stable. */
    const FIXED_GROUPS = new Set(['scene', 'outfit'])

    /** Storage key for saved keyword presets. */
    const PRESET_KEY = 'annerose-workbench.story-presets.v1'

    /** Read the saved keyword presets. */
    function readPresets() {
      try {
        const raw = window.localStorage.getItem(PRESET_KEY)
        const parsed = raw === null ? [] : JSON.parse(raw)
        return Array.isArray(parsed)
          ? parsed.filter(item => item !== null && typeof item === 'object' && typeof item.name === 'string')
          : []
      } catch {
        return []
      }
    }

    /** Persist the keyword presets. */
    function writePresets(list) {
      try {
        window.localStorage.setItem(PRESET_KEY, JSON.stringify(list))
      } catch {
        // A full storage quota must not break the page.
      }
    }

    /** Strip training suffixes from a LoRA file name to suggest its trigger. */
    function baseLoraName(lora) {
      const cleaned = String(lora).replace(/\.safetensors$/iu, '')
      const parts = cleaned.split('_').filter(part => part !== ''
        && !/^(v\d+|e\d+|final|face\d*|clean|crops?|step\d+|s\d+|\d+)$/iu.test(part))
      return parts.length > 0 ? parts.join('_') : cleaned
    }

    /**
     * The trigger a LoRA most likely uses: the configured trigger when the
     * chosen LoRA belongs to the configured family, else its base name.
     */
    function triggerForLora(lora, configuredLora, configuredTrigger) {
      if (lora === configuredLora) return configuredTrigger === '' ? baseLoraName(lora) : configuredTrigger
      return baseLoraName(lora)
    }

    /**
     * Turn one script line into prompt tags.
     *
     * An explicit `|` (or `=>`) wins: everything after it is the prompt. A line
     * that is already English tags is kept as is. Otherwise the Chinese scene
     * words are mapped and any leftover English tags are appended.
     *
     * @param line - one script line.
     * @returns the derived English prompt text.
     */
    function sceneToPrompt(line) {
      const source = line.trim()
      if (source === '') return ''
      const explicit = source.includes('|') ? source.split('|').slice(1).join('|')
        : source.includes('=>') ? source.split('=>').slice(1).join('=>')
          : null
      if (explicit !== null) return explicit.trim()
      const hasEnglishTags = /[a-z][a-z0-9_]*\s*(,|$)/iu.test(source) && !/[\u4e00-\u9fa5]/u.test(source)
      if (hasEnglishTags) return source
      const tags = []
      for (const [word, mapped] of Object.entries(SCENE_ZH)) {
        if (source.includes(word)) tags.push(mapped)
      }
      const leftover = source
        .replace(/[\u4e00-\u9fa5]/gu, ' ')
        .replace(/[^a-zA-Z0-9_, ]/gu, ' ')
        .split(',')
        .map(part => part.trim())
        .filter(part => part !== '')
      const unique = [...new Set([...tags, ...leftover])]
      if (unique.length === 0) return source
      return unique.join(', ')
    }
    /** Tabs of the workbench, in display order. */
    const TABS = ['gallery', 'board', 'outputs', 'dataset', 'story', 'ideas', 'favorites', 'trash']

    /** Local key for the storyboard draft. */
    const STORY_KEY = 'annerose-workbench.story.v1'

    const STYLE_ID = 'annerose-workbench-styles'
    const CSS = `
.aw-page{display:flex;flex-direction:column;width:100%;height:100%;min-width:0;min-height:0;overflow:hidden;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);font-size:14px;line-height:1.6}
.aw-top{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;padding:12px 20px 8px}
.aw-tabs{display:flex;align-items:center;gap:2px}
.aw-tab{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;border:0;border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;cursor:pointer}
.aw-tab:hover{background:var(--dsw-alias-interactive-bg-hover)}
.aw-tab[aria-selected="true"]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.aw-spacer{flex:1 1 auto}
.aw-count{color:var(--dsw-alias-label-secondary);font-size:12px;font-variant-numeric:tabular-nums}
.aw-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;height:30px;padding:0 10px;border:0.5px solid transparent;border-radius:var(--dsw-radius-md,10px);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;line-height:18px;cursor:pointer;box-shadow:inset 0 0 0 0.5px var(--dsw-alias-border-l2)}
.aw-button:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
.aw-button:disabled{opacity:.45;cursor:not-allowed}
.aw-button[data-done="true"]{color:var(--dsw-alias-state-success-primary,var(--dsw-alias-label-primary))}
.aw-buttonPrimary{height:34px;font-size:13px;color:#fff;background:#4d6bfe;box-shadow:none}
.aw-buttonPrimary:hover:not(:disabled){background:#4259e6}
.aw-buttonPrimary:disabled{background:#3a3f52;color:#9aa0b4}
.aw-genStatus{display:flex;align-items:flex-start;gap:6px;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.aw-genStatus[data-error="true"]{color:var(--dsw-alias-state-error-primary)}
.aw-dotLive{flex:none;width:6px;height:6px;margin-top:6px;border-radius:50%;background:#39c07a}
.aw-dotLive[data-off="true"]{background:#c05a5a}
.aw-canvasTabs{position:absolute;top:12px;left:12px;display:flex;align-items:center;gap:2px;padding:3px;border-radius:10px;background:var(--dsw-alias-bg-layer-2);box-shadow:inset 0 0 0 0.5px var(--dsw-alias-border-l2)}
.aw-canvasTab{height:26px;padding:0 9px;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
.aw-canvasTab:hover{background:var(--dsw-alias-interactive-bg-hover)}
.aw-canvasTab[aria-pressed="true"]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.aw-select{box-sizing:border-box;width:100%;height:30px;padding:0 8px;border:0;border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;outline:none}
.aw-input{box-sizing:border-box;width:100%;height:30px;padding:0 9px;border:0;border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;outline:none}
.aw-input::placeholder{color:var(--dsw-alias-label-secondary)}
.aw-results{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:6px;max-height:170px;overflow-y:auto;padding:6px 2px 2px}
.aw-resultThumb{width:100%;aspect-ratio:1/1;padding:0;border:0;border-radius:7px;overflow:hidden;background:var(--dsw-alias-bg-layer-2);cursor:pointer;outline:0}
.aw-resultThumb img{display:block;width:100%;height:100%;object-fit:cover}
.aw-resultThumb[aria-current="true"]{box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.aw-resultItem{position:relative}
.aw-resultDelete{position:absolute;top:-5px;right:-5px;display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;padding:0;border:0;border-radius:50%;background:rgba(20,22,28,.92);color:#fff;cursor:pointer;opacity:0;transition:opacity .12s ease;box-shadow:0 0 0 1px rgba(255,255,255,.28)}
.aw-resultItem:hover .aw-resultDelete,.aw-resultDelete:focus-visible{opacity:1}
.aw-outputDelete{top:6px;right:38px;opacity:0}
.aw-tile:hover .aw-outputDelete,.aw-outputDelete:focus-visible{opacity:1}
.aw-bulkMark{position:absolute;top:6px;left:6px;display:flex;align-items:center;justify-content:center;width:18px;height:18px;border-radius:5px;background:rgba(10,12,16,.65);box-shadow:inset 0 0 0 1px rgba(255,255,255,.45);color:#fff;font-size:11px;line-height:1;pointer-events:none}
.aw-bulkMark[data-on="true"]{background:#4d6bfe;box-shadow:inset 0 0 0 1px #4d6bfe}
.aw-viewerNav{position:absolute;top:50%;transform:translateY(-50%);display:inline-flex;align-items:center;justify-content:center;width:46px;height:46px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;cursor:pointer}
.aw-viewerNav:hover{background:rgba(255,255,255,.3)}
.aw-viewerNav[data-side="left"]{left:18px}
.aw-viewerNav[data-side="right"]{right:18px}
.aw-viewerFoot{position:absolute;left:0;right:0;bottom:16px;display:flex;align-items:center;gap:12px;padding:0 24px;color:#fff;font-size:12px;pointer-events:none}
.aw-loading{flex:none;display:flex;align-items:center;gap:10px;padding:4px 20px 10px;color:var(--dsw-alias-label-secondary);font-size:12px}
.aw-loadingTrack{position:relative;flex:1;height:4px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);overflow:hidden;box-shadow:inset 0 0 0 0.5px var(--dsw-alias-border-l1)}
.aw-loadingFill{position:absolute;top:0;bottom:0;width:38%;border-radius:999px;background:linear-gradient(90deg,rgba(77,107,254,0),#4d6bfe,rgba(77,107,254,0));animation:aw-slide 1.1s ease-in-out infinite}
@keyframes aw-slide{0%{left:-40%}100%{left:100%}}
.aw-loadingDot{flex:none;width:7px;height:7px;border-radius:50%;background:#4d6bfe;animation:aw-pulse 1s ease-in-out infinite}
@keyframes aw-pulse{0%,100%{opacity:.35}50%{opacity:1}}
.aw-compare{position:fixed;inset:0;z-index:70;display:flex;flex-direction:column;background:rgba(8,10,14,.94);color:#fff;padding:16px 20px}
.aw-compareHead{flex:none;display:flex;align-items:center;gap:12px;font-size:14px}
.aw-compareBody{flex:1;display:flex;gap:16px;min-height:0;padding:12px 0}
.aw-compareBody figure{margin:0;flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px}
.aw-compareBody img{display:block;max-width:100%;max-height:calc(100% - 26px);object-fit:contain;border-radius:8px;background:rgba(255,255,255,.05)}
.aw-compareBody figcaption{color:rgba(255,255,255,.72);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.aw-comparePane{display:flex;align-items:center;justify-content:center;width:100%;flex:1;min-height:160px}
.aw-compareFoot{flex:none;display:flex;align-items:center;gap:12px;color:rgba(255,255,255,.75);font-size:12px}
.aw-check{display:inline-flex;align-items:center;gap:5px;color:var(--dsw-alias-label-secondary);font-size:12px;white-space:nowrap}
.aw-check input{accent-color:#4d6bfe}
.aw-more{display:block;margin:12px auto;padding:8px 16px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
.aw-more:hover{background:var(--dsw-alias-interactive-bg-hover)}
.aw-countInput{flex:none;width:62px;height:26px;text-align:center}
.aw-zhText{font-family:inherit;font-size:12.5px;line-height:1.85;max-height:150px}
.aw-storySide{width:320px;overflow:auto}
.aw-storyForm{display:flex;flex-direction:column;gap:8px;padding:0 12px 16px}
.aw-storyText{min-height:220px;max-height:46vh;resize:vertical}
.aw-storyActions{display:flex;align-items:center;gap:10px}
.aw-storyChips{display:flex;flex-wrap:wrap;gap:4px;max-height:130px;overflow:auto;padding:2px 0}
.aw-storyGroup{margin:2px 0 4px}
.aw-storyGroupTitle{margin:0 0 2px;color:var(--dsw-alias-label-secondary);font-size:11px}
.aw-storyLib{display:flex;gap:8px;align-items:center;padding:0 12px 8px}
.aw-storyLib .aw-select{flex:1;min-width:0}
.aw-storyGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:12px}
.aw-scene{min-width:0;display:flex;flex-direction:column;gap:6px;background:var(--dsw-alias-bg-layer-2);border-radius:10px;padding:8px}
.aw-sceneHead{display:flex;align-items:center;gap:6px}
.aw-sceneNo{font-size:12px;color:var(--dsw-alias-label-secondary)}
.aw-sceneImage{display:block;width:100%;aspect-ratio:3/4;padding:0;border:0;border-radius:8px;overflow:hidden;background:var(--dsw-alias-bg-base);cursor:zoom-in}
.aw-sceneImage img{display:block;width:100%;height:100%;object-fit:cover}
.aw-sceneEmpty{display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary);font-size:12px;text-align:center;cursor:default;padding:8px}
.aw-scenePrompt{margin:0;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-primary);max-height:64px;overflow:auto;overflow-wrap:anywhere}
.aw-sceneZh{margin:0;font-size:11px;line-height:1.6;color:var(--dsw-alias-label-secondary);max-height:54px;overflow:auto}
.aw-sceneActions{display:flex;justify-content:flex-end}
.aw-sceneStar{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.aw-sceneStar[data-on="true"]{color:#f4b64a}
.aw-sceneSource{margin:0;font-size:11px;line-height:1.5;color:var(--dsw-alias-label-secondary);max-height:48px;overflow:auto;overflow-wrap:anywhere}
.aw-scenePromptEdit{min-height:70px;max-height:130px;font-size:11px;line-height:1.55;padding:6px 7px}
.aw-thumbEmpty{display:flex;align-items:center;justify-content:center;width:100%;height:100%;padding:8px;color:var(--dsw-alias-label-secondary);font-size:11px;text-align:center;overflow:hidden}
.aw-rowEmpty{display:flex;align-items:center;justify-content:center;width:100%;height:100%;color:var(--dsw-alias-label-secondary);font-size:10px;overflow:hidden}
.aw-imgBroken{display:flex;align-items:center;justify-content:center;width:100%;height:100%;padding:6px;color:var(--dsw-alias-label-secondary);font-size:11px;text-align:center;background:var(--dsw-alias-bg-layer-2);overflow:hidden}
.aw-resizer{flex:none;width:5px;cursor:col-resize;background:transparent;transition:background .15s ease}
.aw-resizer:hover{background:var(--dsw-alias-border-l2)}
.aw-check{display:inline-flex;align-items:center;gap:6px;margin-top:8px;color:var(--dsw-alias-label-secondary);font-size:12px;cursor:pointer}
.aw-check input{accent-color:#4d6bfe}
.aw-sourceSelect{flex:0 0 auto;width:240px;height:32px;box-shadow:inset 0 0 0 0.5px var(--dsw-alias-border-l2)}
.aw-dsGroup{margin-bottom:10px}
.aw-dsGroupTitle{margin:2px 6px 4px;color:var(--dsw-alias-label-secondary);font-size:11px;letter-spacing:.03em;text-transform:uppercase}
.aw-datasetImage{display:block;width:100%;max-height:42vh;object-fit:contain;border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.aw-sideHead .aw-badge{max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.aw-range{display:flex;align-items:center;gap:8px;margin-top:6px}
.aw-range input{flex:1;min-width:0;accent-color:#4d6bfe}
.aw-rangeValue{flex:none;width:34px;text-align:right;color:var(--dsw-alias-label-secondary);font-size:11px;font-variant-numeric:tabular-nums}
.aw-toolbar{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:0 20px 10px}
.aw-search{box-sizing:border-box;display:flex;flex:1 1 260px;align-items:center;gap:8px;height:32px;max-width:420px;min-width:180px;padding:0 8px 0 10px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md,10px);color:var(--dsw-alias-label-secondary)}
.aw-search:focus-within{border-color:var(--dsw-alias-brand-primary)}
.aw-search input{flex:1;min-width:0;border:0;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;outline:none}
.aw-search input::placeholder{color:var(--dsw-alias-label-secondary)}
.aw-clear{display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.aw-clear:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.aw-chips{display:flex;flex-wrap:wrap;align-items:center;gap:4px}
.aw-chip{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border:0;border-radius:var(--dsw-radius-sm,8px);background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;white-space:nowrap;cursor:pointer}
.aw-chip:hover{background:var(--dsw-alias-interactive-bg-hover)}
.aw-chip[aria-pressed="true"]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.aw-main{flex:1;display:flex;min-width:0;min-height:0;border-top:0.5px solid var(--dsw-alias-border-l1)}
.aw-side{flex:none;display:flex;flex-direction:column;width:296px;min-height:0;border-right:0.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1)}
.aw-sideHead{flex:none;display:flex;align-items:center;gap:8px;padding:12px 14px 8px}
.aw-sideTitle{margin:0;font-size:13px;font-weight:500}
.aw-badge{display:inline-flex;align-items:center;height:18px;padding:0 6px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font-size:11px;font-variant-numeric:tabular-nums}
.aw-seg{display:flex;gap:2px;padding:0 10px 8px}
.aw-segBtn{flex:1;height:26px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:12px;cursor:pointer}
.aw-segBtn[aria-pressed="true"]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.aw-rows{flex:1;min-height:0;overflow:auto;padding:2px 8px 16px;scrollbar-gutter:stable}
.aw-listScroll{flex:1;min-height:0;overflow:auto;padding:2px 8px 16px}
.aw-row{box-sizing:border-box;display:flex;align-items:center;gap:10px;width:100%;padding:5px 6px;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;text-align:left;cursor:pointer}
.aw-row:hover{background:var(--dsw-alias-interactive-bg-hover)}
.aw-row[aria-current="true"]{background:var(--dsw-alias-interactive-bg-hover);box-shadow:inset 0 0 0 1px var(--dsw-alias-brand-primary)}
.aw-rowImg{flex:none;width:48px;height:48px;border-radius:6px;overflow:hidden;background:var(--dsw-alias-bg-layer-2)}
.aw-rowImg img{display:block;width:100%;height:100%;object-fit:cover}
.aw-rowBody{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.aw-rowId{font-size:12px;line-height:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.aw-rowMeta{display:flex;align-items:center;gap:6px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:15px}
.aw-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-label-secondary)}
.aw-dot[data-rating="sensitive"]{background:#e8b45a}
.aw-dot[data-rating="questionable"]{background:#e59a5a}
.aw-dot[data-rating="explicit"]{background:#e06a6a}
.aw-canvas{flex:1;min-width:0;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;padding:18px;background:var(--dsw-alias-bg-base)}
.aw-stage{display:inline-flex;align-items:center;justify-content:center;max-width:100%;max-height:100%;border:0;background:transparent;padding:0;cursor:zoom-in}
.aw-stage img{display:block;max-width:100%;max-height:calc(100vh - 230px);object-fit:contain;border-radius:8px;box-shadow:0 8px 30px rgba(0,0,0,.25)}
.aw-canvasBar{position:absolute;top:12px;right:12px;display:flex;align-items:center;gap:2px;padding:3px;border-radius:10px;background:var(--dsw-alias-bg-layer-2);box-shadow:inset 0 0 0 0.5px var(--dsw-alias-border-l2)}
.aw-iconBtn{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:7px;background:transparent;color:var(--dsw-alias-label-secondary);cursor:pointer}
.aw-iconBtn:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.aw-canvasFoot{position:absolute;left:14px;right:14px;bottom:10px;display:flex;align-items:center;gap:10px;color:var(--dsw-alias-label-secondary);font-size:11px;pointer-events:none}
.aw-hint{display:flex;flex-direction:column;align-items:center;gap:10px;color:var(--dsw-alias-label-secondary);font-size:13px;text-align:center}
.aw-panel{flex:none;display:flex;flex-direction:column;width:352px;min-height:0;overflow:auto;padding:14px 16px 20px;border-left:0.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);scrollbar-gutter:stable}
.aw-panelHead{display:flex;align-items:center;gap:8px;margin-bottom:12px}
.aw-panelTitle{margin:0;font-size:14px;font-weight:500}
.aw-panelKicker{color:var(--dsw-alias-label-secondary);font-size:11px}
.aw-field{margin-top:14px}
.aw-fieldHead{display:flex;align-items:center;gap:8px;margin-bottom:5px}
.aw-label{font-size:12px;color:var(--dsw-alias-label-secondary)}
.aw-text{box-sizing:border-box;width:100%;min-height:112px;max-height:280px;resize:vertical;margin:0;padding:9px 10px;border:0;border-radius:8px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere;overflow:auto}
.aw-textShort{min-height:64px;max-height:150px}
.aw-textEmpty{color:var(--dsw-alias-label-secondary);font-style:italic}
.aw-tags{display:flex;flex-wrap:wrap;gap:5px;max-height:150px;overflow:auto}
.aw-tag{height:23px;padding:0 8px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:11px;line-height:21px;cursor:pointer}
.aw-tag:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.aw-info{display:flex;flex-direction:column;gap:4px;color:var(--dsw-alias-label-secondary);font-size:11px;line-height:1.55;overflow-wrap:anywhere}
.aw-panelActions{display:flex;flex-direction:column;gap:8px;margin-top:16px}
.aw-gridWrap{flex:1;min-height:0;overflow:auto;padding:16px 20px 32px;scrollbar-gutter:stable}
.aw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}
.aw-tile{position:relative;min-width:0}
.aw-thumb{box-sizing:border-box;display:block;width:100%;aspect-ratio:3/4;padding:0;border:0;border-radius:8px;background:var(--dsw-alias-bg-layer-2);overflow:hidden;cursor:pointer;outline:0}
.aw-thumb img{display:block;width:100%;height:100%;object-fit:cover}
.aw-thumb[aria-current="true"]{box-shadow:inset 0 0 0 2px var(--dsw-alias-brand-primary)}
.aw-star{position:absolute;top:6px;right:6px;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;padding:0;border:0;border-radius:50%;background:rgba(12,14,18,.55);color:#fff;cursor:pointer;opacity:0;transition:opacity .12s ease}
.aw-tile:hover .aw-star,.aw-star[data-on="true"],.aw-star:focus-visible{opacity:1}
.aw-star[data-on="true"]{color:#f4b64a}
.aw-tileId{display:flex;align-items:center;gap:5px;margin-top:4px;color:var(--dsw-alias-label-secondary);font-size:11px}
.aw-tileId span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.aw-ideas{padding:16px 24px 32px;overflow:auto}
.aw-ideas h2{margin:0 0 4px;font-size:14px;font-weight:500}
.aw-ideas p{margin:0 0 14px;color:var(--dsw-alias-label-secondary);font-size:12px}
.aw-cloud{display:flex;flex-wrap:wrap;gap:6px}
.aw-cloudTag{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 10px;border:0.5px solid var(--dsw-alias-border-l2);border-radius:999px;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
.aw-cloudTag:hover{background:var(--dsw-alias-interactive-bg-hover)}
.aw-cloudTag b{color:var(--dsw-alias-label-secondary);font-weight:400;font-size:11px}
.aw-notice{display:flex;flex-direction:column;align-items:flex-start;gap:10px;padding:32px 24px;color:var(--dsw-alias-label-secondary);font-size:13px}
.aw-noticeError{color:var(--dsw-alias-state-error-primary)}
.aw-empty{padding:60px 0;color:var(--dsw-alias-label-secondary);font-size:13px;text-align:center}
.aw-lightbox{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(8,10,14,.82);cursor:zoom-out}
.aw-lightbox img{max-width:92vw;max-height:88vh;object-fit:contain;border-radius:6px;cursor:default}
.aw-lightboxClose{position:absolute;top:16px;right:16px;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.18);color:#fff;cursor:pointer}
.aw-lightboxClose:hover{background:rgba(255,255,255,.3)}
@media (max-width:1080px){
  .aw-panel{width:310px}
  .aw-side{width:250px}
}
@media (max-width:900px){
  .aw-main{flex-direction:column}
  .aw-side{width:auto;border-right:0;border-bottom:0.5px solid var(--dsw-alias-border-l1);max-height:38vh}
  .aw-panel{width:auto;border-left:0;border-top:0.5px solid var(--dsw-alias-border-l1)}
  .aw-canvas{min-height:280px}
}
`

    const EN = {
      panel: 'Annerose workbench',
      title: 'Annerose workbench',
      close: 'Back to conversation',
      refresh: 'Reload records',
      tabGallery: 'Gallery',
      tabBoard: 'Workbench',
      tabOutputs: 'Outputs',
      tabDataset: 'Data',
      tabIdeas: 'Ideas',
      tabFavorites: 'Favorites',
      tabTrash: 'Trash',
      trashEmpty: 'Trash is empty.',
      trashPick: 'Pick a deleted image to restore or purge it.',
      restoreItem: 'Restore',
      purgeItem: 'Delete permanently',
      trashEmptyAll: 'Empty trash',
      trashEmptyConfirm: 'Permanently delete every file in the trash?',
      tabLabel: 'Views',
      searchPlaceholder: 'Search prompt or tag',
      searchLabel: 'Search prompts and tags',
      clearSearch: 'Clear search',
      ratingLabel: 'Rating filter',
      ratingAll: 'All',
      'rating.sensitive': 'Sensitive',
      'rating.questionable': 'Questionable',
      'rating.explicit': 'Explicit',
      records: 'Records',
      recent: 'All records',
      favoritesOnly: 'Favorites',
      summary: '{shown} / {total}',
      loading: 'Reading the prompt table…',
      loadFailed: 'Could not read the prompt table: {message}',
      retry: 'Retry',
      empty: 'No record matches the current search and filters.',
      resetFilters: 'Clear filters',
      emptyBoard: 'Pick a record on the left to see its image and prompt here.',
      prompt: 'Prompt',
      negative: 'Negative prompt',
      tags: 'Tags',
      noPrompt: '(empty)',
      noTags: '(no tags)',
      noNegative: '(none)',
      copyPrompt: 'Copy prompt',
      copyNegative: 'Copy negative',
      copied: 'Copied',
      copyFailed: 'Copy failed',
      favoriteAdd: 'Add to favorites',
      favoriteRemove: 'Remove from favorites',
      details: 'Details',
      sourceFile: 'Source file',
      dimensions: '{width} × {height}',
      openRecord: 'Open record {id}',
      openImage: 'Enlarge image',
      closeImage: 'Close image',
      fullscreen: 'Fullscreen',
      exitFullscreen: 'Exit fullscreen',
      searchTag: 'Search tag {tag}',
      prev: 'Previous record',
      next: 'Next record',
      ideasTitle: 'Tags in this table',
      ideasHint: 'Pick a tag to filter the records.',
      noTagsAtAll: 'No tags recorded.',
      index: '{current} / {total}',
      dataTable: 'Prompt table',
      regenerate: 'Regenerate',
      generating: 'Sampling…',
      generated: 'Generated',
      reference: 'Reference',
      comfyReady: 'ComfyUI connected · {lora}',
      comfyOffline: 'ComfyUI is not running at {url}',
      generateFailed: '{message}',
      loraLabel: 'LoRA',
      strengthLabel: 'Strength',
      triggerLabel: 'Trigger',
      triggerPlaceholder: 'LoRA trigger word',
      promptEditHint: 'Edit the text before sampling',
      resetPrompt: 'Reset to record',
      edited: 'edited',
      outputCount: '{count} generated',
      outputEmpty: 'No generated image yet.',
      outputPick: 'Pick a generated image to see its prompt and settings.',
      outputOnlyCurrent: 'Only this record',
      seedLabel: 'Seed',
      samplerLabel: 'Sampler',
      noMeta: 'This file carries no sampling metadata.',
      openOutput: 'Open generated image',
      datasetTitle: 'Training data',
      datasetPick: 'Pick a dataset version on the left.',
      datasetLoading: 'Reading the dataset…',
      datasetEmpty: 'This version has no image.',
      copyCaption: 'Copy caption',
      captionLabel: 'Caption',
      imageCount: '{count} images',
      noCaption: '(no caption file)',
      sourceLabel: 'Source',
      loadingRecords: 'Reading {label}…',
      sessionResults: 'Generations',
      deleteRecord: 'Delete record',
      deleteRecordConfirm: 'Remove this run from the history? The image file stays on disk.',
      compareTitle: 'Training image vs generated',
      trainingImage: 'Training image',
      generatedImage: 'Generated',
      compareStart: 'Sample and compare',
      compareAgain: 'Sample again',
      countLabel: 'Batch',
      seedLock: 'Lock',
      seedRandom: 'random',
      seedRoll: 'Roll a random seed and lock it',
      zhGloss: 'Chinese gloss',
      copyZh: 'Copy gloss',
      tabStory: 'Storyboard',
      storyTitle: 'Title',
      storyScript: 'Script',
      storyHint: 'One shot per line. Chinese scene words are mapped to tags; use "|" to write the English prompt yourself.',
      storyGenerate: 'Generate all scenes',
      storyGenerating: 'Generating {done}/{total}',
      storyBoard: 'Storyboard',
      storyEmpty: 'Write a script or paste one shot per line, then generate.',
      sceneEmpty: 'Not generated',
      sceneFailed: 'Failed',
      sceneAgain: 'Regenerate',
      storyPrefix: 'Shared prefix (character / style)',
      storyParse: 'Build prompts',
      storyTheme: 'Theme (setting / situation)',
      storyAI: 'AI writes script',
      storyAIBusy: 'Writing…',
      storyShots: 'Shots',
      storyLibrary: 'Script library',
      storyNewOption: 'New script…',
      storyNewScript: 'New',
      favEmpty: 'No favorites yet — star an image to copy it here.',
      favPick: 'Pick a favorite to see its prompt and settings.',
      fileMissing: 'File missing',
      prevResult: 'Previous generation',
      nextResult: 'Next generation',
      customKeyword: 'Custom keyword',
      addKeyword: 'Add',
      referenceLabel: 'Reference image (IP-Adapter)',
      referenceWeight: 'Reference strength',
      queuePosition: 'queued #{position}',
      loadMore: 'Show {count} more',
      randomize: 'Random',
      presets: 'Presets',
      savePreset: 'Save preset',
      presetName: 'Preset name',
      presetDefault: 'New preset',
      dragResize: 'Drag to resize',
      reveal: 'Open location',
      outputSearchPlaceholder: 'Search prompt, file or record',
      sortLabel: 'Sort',
      sortNew: 'Newest first',
      sortOld: 'Oldest first',
      allLoras: 'All LoRAs',
      download: 'Download',
      bulkManage: 'Manage',
      selectAll: 'Select all',
      deleteSelected: 'Delete ({count})',
      bulkDeleteConfirm: 'Remove {count} selected runs from the history? The image files stay on disk.',
    }
    const ZH = {
      panel: 'Annerose 工作台',
      title: 'Annerose 工作台',
      close: '返回对话',
      refresh: '重新读取',
      tabGallery: '图库',
      tabBoard: '工作台',
      tabOutputs: '输出',
      tabDataset: '数据',
      tabIdeas: '灵感',
      tabFavorites: '收藏',
      tabTrash: '回收站',
      trashEmpty: '回收站是空的。',
      trashPick: '选一张已删除的图，可恢复或彻底删除。',
      restoreItem: '恢复',
      purgeItem: '彻底删除',
      trashEmptyAll: '清空回收站',
      trashEmptyConfirm: '确定彻底删除回收站里的所有文件？',
      tabLabel: '视图',
      searchPlaceholder: '搜索提示词或标签',
      searchLabel: '搜索提示词与标签',
      clearSearch: '清除搜索',
      ratingLabel: '分级筛选',
      ratingAll: '全部',
      'rating.sensitive': 'Sensitive',
      'rating.questionable': 'Questionable',
      'rating.explicit': 'Explicit',
      records: '记录',
      recent: '全部记录',
      favoritesOnly: '收藏',
      summary: '{shown} / {total}',
      loading: '正在读取提示词表…',
      loadFailed: '无法读取提示词表：{message}',
      retry: '重试',
      empty: '当前搜索与筛选条件下没有匹配的记录。',
      resetFilters: '清除筛选',
      emptyBoard: '从左侧选择一条记录，这里会显示大图和提示词。',
      prompt: '提示词',
      negative: '负面提示词',
      tags: '标签',
      noPrompt: '（空）',
      noTags: '（无标签）',
      noNegative: '（无）',
      copyPrompt: '复制提示词',
      copyNegative: '复制负面提示词',
      copied: '已复制',
      copyFailed: '复制失败',
      favoriteAdd: '加入收藏',
      favoriteRemove: '取消收藏',
      details: '信息',
      sourceFile: '原图路径',
      dimensions: '{width} × {height}',
      openRecord: '打开记录 {id}',
      openImage: '放大图片',
      closeImage: '关闭图片',
      fullscreen: '全屏',
      exitFullscreen: '退出全屏',
      searchTag: '搜索标签 {tag}',
      prev: '上一条',
      next: '下一条',
      ideasTitle: '这张表里的标签',
      ideasHint: '点一个标签，用它过滤记录。',
      noTagsAtAll: '没有标签。',
      index: '{current} / {total}',
      dataTable: '提示词表',
      regenerate: '重新生成',
      generating: '生成中…',
      generated: '生成结果',
      reference: '参考图',
      comfyReady: 'ComfyUI 已连接 · {lora}',
      comfyOffline: 'ComfyUI 没有在 {url} 运行',
      generateFailed: '{message}',
      loraLabel: 'LoRA',
      strengthLabel: '强度',
      triggerLabel: '触发词',
      triggerPlaceholder: 'LoRA 触发词（留空则不加）',
      promptEditHint: '可以直接改，生成用改后的文本',
      resetPrompt: '恢复原提示词',
      edited: '已改',
      outputCount: '共 {count} 张生成',
      outputEmpty: '还没有生成过图片。',
      outputPick: '选一张生成结果，这里显示它的提示词和参数。',
      outputOnlyCurrent: '只看这条记录',
      seedLabel: '种子',
      samplerLabel: '采样器',
      noMeta: '这个文件里没有采样参数。',
      openOutput: '查看大图',
      datasetTitle: '训练集',
      datasetPick: '在左侧选一个数据集版本。',
      datasetLoading: '正在读取数据集…',
      datasetEmpty: '这个版本里没有图片。',
      copyCaption: '复制 caption',
      captionLabel: 'Caption',
      imageCount: '{count} 张',
      noCaption: '（没有 caption 文件）',
      sourceLabel: '数据源',
      loadingRecords: '正在读取 {label}…',
      sessionResults: '生成记录',
      deleteRecord: '删除记录',
      deleteRecordConfirm: '从历史里移除这条生成记录？图片文件会保留。',
      compareTitle: '训练图 vs 生成图',
      trainingImage: '训练图',
      generatedImage: '生成图',
      compareStart: '生成并对比',
      compareAgain: '再来一张',
      countLabel: '数量',
      seedLock: '锁定',
      seedRandom: '随机',
      seedRoll: '随机一个种子并锁定',
      zhGloss: '中文对照',
      copyZh: '复制中文',
      tabStory: '剧本',
      storyTitle: '标题',
      storyScript: '剧本',
      storyHint: '一行一幕。中文场景词会自动转成标签；也可以用「|」直接写英文提示词。',
      storyGenerate: '生成全部',
      storyGenerating: '生成中 {done}/{total}',
      storyBoard: '分镜',
      storyEmpty: '写一段剧本，或一行一幕粘进来，然后生成。',
      sceneEmpty: '未生成',
      sceneFailed: '失败',
      sceneAgain: '重生成',
      storyPrefix: '统一前缀（角色 / 风格）',
      storyParse: '解析提示词',
      storyTheme: '主题（场景 / 情境）',
      storyAI: 'AI 写剧本',
      storyAIBusy: '生成中…',
      storyShots: '幕数',
      storyLibrary: '剧本库',
      storyNewOption: '新建剧本…',
      storyNewScript: '新建',
      favEmpty: '还没有收藏——给图片点星就会复制到这里。',
      favPick: '选一张收藏的图，查看提示词和参数。',
      fileMissing: '文件缺失',
      prevResult: '上一张生成',
      nextResult: '下一张生成',
      customKeyword: '自定义关键词',
      addKeyword: '添加',
      referenceLabel: '参考图（IP-Adapter）',
      referenceWeight: '参考强度',
      queuePosition: '排队第 {position} 位',
      loadMore: '再显示 {count} 项',
      randomize: '随机搭配',
      presets: '预设',
      savePreset: '存为预设',
      presetName: '预设名称',
      presetDefault: '新预设',
      dragResize: '拖动调整宽度',
      reveal: '打开位置',
      outputSearchPlaceholder: '搜索 prompt、文件名或记录',
      sortLabel: '排序',
      sortNew: '最新在前',
      sortOld: '最早在前',
      allLoras: '全部 LoRA',
      download: '下载',
      bulkManage: '批量管理',
      selectAll: '全选',
      deleteSelected: '删除所选（{count}）',
      bulkDeleteConfirm: '从历史移除选中的 {count} 条记录？图片文件会保留。',
    }

    /** Defaults used when nothing valid is stored. */
    const DEFAULTS = {
      favorites: [],
      query: '',
      rating: 'all',
      tab: 'board',
      selectedId: null,
      lora: '',
      strength: 0.85,
      trigger: null,
      loraTriggers: {},
      edited: {},
      source: 'table',
      count: 1,
      seedLock: false,
      seed: '',
      reference: false,
      referenceWeight: 0.6,
      outputFavorites: [],
      detailWidth: 352,
    }

    /**
     * Normalize a stored preference record, dropping anything unusable.
     * @param value - parsed `localStorage` value.
     * @returns complete preferences.
     */
    function normalize(value) {
      if (value === null || typeof value !== 'object') return DEFAULTS
      return {
        favorites: Array.isArray(value.favorites) ? value.favorites.filter(id => typeof id === 'string') : [],
        query: typeof value.query === 'string' ? value.query : '',
        rating: RATING_VALUES.includes(value.rating) ? value.rating : 'all',
        tab: TABS.includes(value.tab) ? value.tab : 'board',
        selectedId: typeof value.selectedId === 'string' ? value.selectedId : null,
        lora: typeof value.lora === 'string' ? value.lora : '',
        strength: Number.isFinite(value.strength) && value.strength > 0 && value.strength <= 2 ? value.strength : 0.85,
        trigger: typeof value.trigger === 'string' ? value.trigger : null,
        loraTriggers: value.loraTriggers !== null && typeof value.loraTriggers === 'object'
          ? Object.fromEntries(Object.entries(value.loraTriggers)
            .filter(([key, trigger]) => key !== '' && typeof trigger === 'string'))
          : {},
        edited: normalizeEdited(value.edited),
        source: typeof value.source === 'string' && (
          value.source === 'table'
          || value.source.startsWith('dataset:')
          || value.source.startsWith('script:')
          || value.source.startsWith('raw:'))
          ? value.source
          : 'table',
        count: [1, 2, 3, 4].includes(value.count) ? value.count : 1,
        seedLock: value.seedLock === true,
        seed: typeof value.seed === 'string' ? value.seed : (Number.isFinite(value.seed) ? String(value.seed) : ''),
        reference: value.reference === true,
        referenceWeight: Number.isFinite(value.referenceWeight)
          ? Math.min(1.2, Math.max(0.1, value.referenceWeight))
          : 0.6,
        outputFavorites: Array.isArray(value.outputFavorites)
          ? value.outputFavorites.filter(key => typeof key === 'string')
          : [],
        detailWidth: Number.isFinite(value.detailWidth)
          ? Math.min(800, Math.max(240, Math.trunc(value.detailWidth)))
          : 352,
      }
    }

    /**
     * Keep only the prompt edits that carry text.
     * @param value - the stored per-record edit map.
     * @returns a map from record id to `{ prompt?, negative? }`.
     */
    function normalizeEdited(value) {
      const out = {}
      if (value === null || typeof value !== 'object') return out
      for (const [id, entry] of Object.entries(value)) {
        if (entry === null || typeof entry !== 'object') continue
        const next = {}
        if (typeof entry.prompt === 'string') next.prompt = entry.prompt
        if (typeof entry.negative === 'string') next.negative = entry.negative
        if (Object.keys(next).length > 0) out[id] = next
      }
      return out
    }

    /**
     * Read this browser's saved favorites, filters and open tab.
     * @returns the stored preferences, or the defaults when nothing valid is stored.
     */
    function readPreferences() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY)
        if (raw === null) return DEFAULTS
        return normalize(JSON.parse(raw))
      } catch (error) {
        console.warn('annerose-workbench: stored preferences are unreadable:', error)
        return DEFAULTS
      }
    }

    /**
     * Save favorites, filters and open tab in this browser.
     * @param next - the full preference record.
     */
    function writePreferences(next) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
      } catch (error) {
        console.warn('annerose-workbench: could not save preferences:', error)
      }
    }

    /** Read the storyboard draft kept in this browser. */
    /** A fresh, unsaved storyboard. */
    function blankScript() {
      return {
        id: `s${Date.now().toString(36)}${String(Math.floor(Math.random() * 1000))}`,
        title: '',
        prefix: '',
        theme: '',
        keywords: [],
        shots: 6,
        text: '',
        scenes: [],
        lora: '',
        strength: null,
        trigger: null,
      }
    }

    /** Normalize one stored or loaded storyboard. */
    function normalizeScript(raw) {
      const base = blankScript()
      if (raw === null || typeof raw !== 'object') return base
      return {
        id: typeof raw.id === 'string' && raw.id !== '' ? raw.id : base.id,
        title: typeof raw.title === 'string' ? raw.title : '',
        prefix: typeof raw.prefix === 'string' ? raw.prefix : '',
        theme: typeof raw.theme === 'string' ? raw.theme : '',
        keywords: Array.isArray(raw.keywords) ? raw.keywords.filter(value => typeof value === 'string') : [],
        shots: Number.isFinite(raw.shots) ? raw.shots : 6,
        text: typeof raw.text === 'string' ? raw.text : '',
        scenes: Array.isArray(raw.scenes) ? raw.scenes : [],
        lora: typeof raw.lora === 'string' ? raw.lora : '',
        strength: Number.isFinite(raw.strength) ? raw.strength : null,
        trigger: typeof raw.trigger === 'string' ? raw.trigger : null,
      }
    }

    function readStory() {
      try {
        const raw = window.localStorage.getItem(STORY_KEY)
        if (raw === null) return { ...blankScript(), id: '' }
        const parsed = JSON.parse(raw)
        return normalizeScript(parsed)
      } catch {
        return { ...blankScript(), id: '' }
      }
    }

    /** Save the storyboard draft in this browser. */
    function writeStory(value) {
      try {
        window.localStorage.setItem(STORY_KEY, JSON.stringify(value))
      } catch {
        // A full storage quota must not break the page.
      }
    }

    /** Copy text, falling back to a hidden textarea on insecure origins. */
    async function copyText(text) {
      try {
        if (navigator.clipboard !== undefined) {
          await navigator.clipboard.writeText(text)
          return true
        }
      } catch {
        // Fall through to the selection-based copy below.
      }
      try {
        const area = document.createElement('textarea')
        area.value = text
        area.setAttribute('readonly', '')
        area.style.position = 'fixed'
        area.style.opacity = '0'
        document.body.appendChild(area)
        area.select()
        const ok = document.execCommand('copy')
        area.remove()
        return ok
      } catch {
        return false
      }
    }

    /** The browser URL of one record's image. */
    function imageUrl(item) {
      if (typeof item.imageUrl === 'string') return item.imageUrl
      return `${ROUTE}/image?id=${encodeURIComponent(item.id)}`
    }

    /** The sampling frame for a record, matching the Host's one-megapixel rule. */
    function frameSize(width, height) {
      const w = Number.isFinite(width) && width > 0 ? width : 1024
      const h = Number.isFinite(height) && height > 0 ? height : 1024
      const scale = Math.sqrt(1048576 / (w * h))
      const snap = value => Math.max(512, Math.min(1536, Math.round(value / 64) * 64))
      return { width: snap(w * scale), height: snap(h * scale) }
    }

    /** Enter or leave real browser fullscreen for one element. */
    function toggleFullscreen(element) {
      if (typeof document === 'undefined') return
      if (document.fullscreenElement !== null) {
        document.exitFullscreen?.()
        return
      }
      const request = element?.requestFullscreen
      if (typeof request === 'function') {
        Promise.resolve(request.call(element)).catch(() => {})
      }
    }

    /**
     * The browser URL of one generated file. History rows name their output
     * root and are read straight from disk; a just-finished run is read back
     * through ComfyUI's view route.
     */
    function outputImageUrl(item) {
      const subfolder = typeof item.subfolder === 'string' ? item.subfolder : ''
      const bust = item.at === undefined ? '' : `&v=${String(item.at)}`
      if (typeof item.dir === 'string' && item.dir !== '') {
        return `${ROUTE}/output-image?dir=${encodeURIComponent(item.dir)}`
          + `&subfolder=${encodeURIComponent(subfolder)}`
          + `&filename=${encodeURIComponent(item.filename)}${bust}`
      }
      return `${ROUTE}/generated?filename=${encodeURIComponent(item.filename)}`
        + `&subfolder=${encodeURIComponent(subfolder)}`
        + `&type=${encodeURIComponent(typeof item.type === 'string' ? item.type : 'output')}${bust}`
    }

    /** The rating label shown for a record. */
    function ratingText(rating, t) {
      return RATING_VALUES.includes(rating) ? t(`rating.${rating}`) : rating
    }

    function SearchGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true',
      },
      h('circle', { cx: 9, cy: 9, r: 5.5, stroke: 'currentColor', strokeWidth: 1.6 }),
      h('path', { d: 'm13.2 13.2 4 4', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }))
    }

    /**
     * An image that degrades to a readable placeholder when its file is gone,
     * instead of leaving the browser's broken-image glyph in the grid.
     */
    function PreviewImage({ src, alt, className, t }) {
      const [broken, setBroken] = useState(false)
      useEffect(() => { setBroken(false) }, [src])
      if (src === '' || src === undefined || broken) {
        return h('span', { className: `${className ?? ''} aw-imgBroken` }, t('fileMissing'))
      }
      return h('img', {
        src,
        alt,
        className,
        loading: 'lazy',
        decoding: 'async',
        onError: () => { setBroken(true) },
      })
    }

    function CloseGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true',
      },
      h('path', {
        d: 'm5.5 5.5 9 9m0-9-9 9',
        stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round',
      }))
    }

    function RefreshGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true',
      },
      h('path', {
        d: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4.5V9h-4.5',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
      }))
    }

    function ExpandGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true',
      },
      h('path', {
        d: 'M4 9V4h5M20 15v5h-5M20 9V4h-5M4 15v5h5',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round',
      }))
    }

    function FolderGlyph({ size }) {

      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true',
      },
      h('path', {
        d: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinejoin: 'round',
      }))
    }

    function TrashGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true',
      },
      h('path', {
        d: 'M4 7h16M9 7V5h6v2M7 7l1 13h8l1-13M10 11v6M14 11v6',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
      }))
    }

    function StarGlyph({ size, filled }) {

      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', 'aria-hidden': 'true',
      },
      h('path', {
        d: 'm10 2.8 2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.1l5-.7Z',
        fill: filled ? 'currentColor' : 'none',
        stroke: 'currentColor', strokeWidth: 1.4, strokeLinejoin: 'round',
      }))
    }

    function ChevronGlyph({ size, direction }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true',
      },
      h('path', {
        d: direction === 'left' ? 'm12 5-5 5 5 5' : 'm8 5 5 5-5 5',
        stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round',
      }))
    }

    function GridGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true',
      },
      h('rect', { x: 3, y: 3, width: 5.5, height: 5.5, rx: 1.4, stroke: 'currentColor', strokeWidth: 1.5 }),
      h('rect', { x: 11.5, y: 3, width: 5.5, height: 5.5, rx: 1.4, stroke: 'currentColor', strokeWidth: 1.5 }),
      h('rect', { x: 3, y: 11.5, width: 5.5, height: 5.5, rx: 1.4, stroke: 'currentColor', strokeWidth: 1.5 }),
      h('rect', { x: 11.5, y: 11.5, width: 5.5, height: 5.5, rx: 1.4, stroke: 'currentColor', strokeWidth: 1.5 }))
    }

    function BoardGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true',
      },
      h('rect', { x: 2.8, y: 3.2, width: 5.6, height: 13.6, rx: 1.4, stroke: 'currentColor', strokeWidth: 1.5 }),
      h('rect', { x: 11.2, y: 3.2, width: 6, height: 6, rx: 1.4, stroke: 'currentColor', strokeWidth: 1.5 }),
      h('rect', { x: 11.2, y: 11.8, width: 6, height: 5, rx: 1.4, stroke: 'currentColor', strokeWidth: 1.5 }))
    }

    function SparkGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true',
      },
      h('path', {
        d: 'M10 2.6l1.6 4.2 4.2 1.6-4.2 1.6L10 14.2 8.4 10 4.2 8.4l4.2-1.6Z',
        stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round',
      }))
    }

    function ZoomGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true',
      },
      h('circle', { cx: 9, cy: 9, r: 5.5, stroke: 'currentColor', strokeWidth: 1.6 }),
      h('path', { d: 'm13.2 13.2 4 4M7 9h4M9 7v4', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' }))
    }

    function ImageGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true',
      },
      h('rect', { x: 2.8, y: 3.6, width: 14.4, height: 12.8, rx: 2, stroke: 'currentColor', strokeWidth: 1.5 }),
      h('circle', { cx: 7.2, cy: 8, r: 1.4, stroke: 'currentColor', strokeWidth: 1.3 }),
      h('path', { d: 'm3.4 14.6 4.2-4.2 3 3 2.2-2.2 4.4 4.4', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    /** An unmistakable loading bar: dot, sliding track and a label. */
    function LoadingBar({ label }) {
      return h('div', { className: 'aw-loading', role: 'status', 'aria-live': 'polite' },
        h('span', { className: 'aw-loadingDot' }),
        h('div', { className: 'aw-loadingTrack' }, h('div', { className: 'aw-loadingFill' })),
        h('span', null, label))
    }

    function LayersGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true',
      },
      h('path', { d: 'm10 2.8 7 3.6-7 3.6-7-3.6Z', stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round' }),
      h('path', { d: 'm3 10.4 7 3.6 7-3.6', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      h('path', { d: 'm3 14.2 7 3.4 7-3.4', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function BookGlyph({ size }) {
      return h('svg', {
        width: size, height: size, viewBox: '0 0 20 20', fill: 'none', 'aria-hidden': 'true',
      },
      h('path', {
        d: 'M10 4.6C8.4 3.4 6.3 3 4.2 3.2v12.4c2.1-.2 4.2.2 5.8 1.4 1.6-1.2 3.7-1.6 5.8-1.4V3.2C13.7 3 11.6 3.4 10 4.6Z',
        stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round',
      }),
      h('path', { d: 'M10 4.8v12.2', stroke: 'currentColor', strokeWidth: 1.3 }))
    }

    /** One thumbnail card in the gallery and favorites grids. */
    function Tile({ item, selected, favorite, onOpen, onToggleFavorite, t }) {
      const src = imageUrl(item)
      return h('div', { className: 'aw-tile' },
        h('button', {
          type: 'button',
          className: 'aw-thumb',
          'aria-current': selected ? 'true' : 'false',
          'aria-label': t('openRecord', { id: item.id }),
          title: item.file !== '' ? item.file : item.id,
          onClick: () => { onOpen(item.id) },
        }, src === ''
          ? h('span', { className: 'aw-thumbEmpty' }, item.file !== '' ? item.file : item.id)
          : h('img', {
            src,
            alt: item.file !== '' ? item.file : item.id,
            loading: 'lazy',
            decoding: 'async',
          })),
        h('button', {
          type: 'button',
          className: 'aw-star',
          'data-on': favorite ? 'true' : 'false',
          'aria-pressed': favorite ? 'true' : 'false',
          'aria-label': favorite ? t('favoriteRemove') : t('favoriteAdd'),
          title: favorite ? t('favoriteRemove') : t('favoriteAdd'),
          onClick: (event) => { event.stopPropagation(); onToggleFavorite(item.id) },
        }, h(StarGlyph, { size: 14, filled: favorite })),
        h('div', { className: 'aw-tileId' },
          h('span', { className: 'aw-dot', 'data-rating': item.rating }),
          h('span', { title: item.id }, item.id)))
    }

    /** One row in the left record list. */
    function RecordRow({ item, selected, favorite, onOpen, t }) {
      const src = imageUrl(item)
      return h('button', {
        type: 'button',
        className: 'aw-row',
        'aria-current': selected ? 'true' : 'false',
        'aria-label': t('openRecord', { id: item.id }),
        onClick: () => { onOpen(item.id) },
      },
      h('span', { className: 'aw-rowImg' }, src === ''
        ? h('span', { className: 'aw-rowEmpty' }, item.file !== '' ? item.file : '')
        : h('img', {
          src,
          alt: item.file !== '' ? item.file : item.id,
          loading: 'lazy',
          decoding: 'async',
        })),
      h('span', { className: 'aw-rowBody' },
        h('span', { className: 'aw-rowId' }, item.id),
        h('span', { className: 'aw-rowMeta' },
          item.rating !== '' ? h('span', { className: 'aw-dot', 'data-rating': item.rating }) : null,
          item.rating !== '' ? h('span', null, ratingText(item.rating, t)) : null,
          favorite ? h(StarGlyph, { size: 11, filled: true }) : null)))
    }

    /** The right-hand prompt panel for the selected record. */
    function PromptPanel({
      item, favorite, copied, run, active, comfy, lora, strength, trigger, draft,
      count, seed, seedLock, onCount, onSeed, onSeedLock,
      reference, referenceWeight, onReference, onReferenceWeight,
      results, activeFile, onPickFile, onDeleteResult,
      onCopy, onToggleFavorite, onSearchTag, onGenerate, onLora, onStrength, onTrigger,
      onEditPrompt, onEditNegative, onResetEdit, t,
    }) {
      const dims = item.width !== null && item.height !== null
        ? t('dimensions', { width: item.width, height: item.height })
        : ''
      const loraOptions = comfy.loras
      const currentLora = loraOptions.includes(lora)
        ? lora
        : loraOptions.includes(comfy.lora)
          ? comfy.lora
          : loraOptions[0] ?? ''
      const triggerValue = trigger === null ? comfy.trigger : trigger
      const promptText = typeof draft.prompt === 'string' ? draft.prompt : item.prompt
      const negativeText = typeof draft.negative === 'string' ? draft.negative : item.negative
      const isEdited = typeof draft.prompt === 'string' || typeof draft.negative === 'string'
      return h('aside', { className: 'aw-panel', 'aria-label': t('details') },
        h('div', { className: 'aw-panelHead' },
          h('h2', { className: 'aw-panelTitle' }, t('prompt')),
          h('span', { className: 'aw-spacer' }),
          h('span', { className: 'aw-panelKicker' }, item.id)),
        h('span', { className: 'aw-fieldHead' },
          h('span', { className: 'aw-badge' }, ratingText(item.rating, t)),
          dims !== '' ? h('span', { className: 'aw-badge' }, dims) : null),
        h('div', { className: 'aw-field' },
          h('div', { className: 'aw-fieldHead' },
            h('span', { className: 'aw-label' }, t('prompt')),
            isEdited ? h('span', { className: 'aw-badge' }, t('edited')) : null,
            h('span', { className: 'aw-spacer' }),
            isEdited ? h('button', {
              type: 'button',
              className: 'aw-button',
              onClick: onResetEdit,
            }, t('resetPrompt')) : null,
            h('button', {
              type: 'button',
              className: 'aw-button',
              disabled: promptText === '',
              'data-done': copied === 'prompt' ? 'true' : 'false',
              onClick: () => { onCopy('prompt', promptText) },
            }, copied === 'prompt' ? t('copied') : t('copyPrompt'))),
          h('textarea', {
            className: promptText === '' ? 'aw-text aw-textEmpty' : 'aw-text',
            spellCheck: false,
            value: promptText === '' ? t('noPrompt') : promptText,
            'aria-label': t('prompt'),
            onChange: (event) => { onEditPrompt(event.target.value) },
          })),
        h('div', { className: 'aw-field' },
          h('div', { className: 'aw-fieldHead' },
            h('span', { className: 'aw-label' }, t('zhGloss')),
            h('span', { className: 'aw-spacer' }),
            h('button', {
              type: 'button',
              className: 'aw-button',
              disabled: promptText === '',
              'data-done': copied === 'zh' ? 'true' : 'false',
              onClick: () => { onCopy('zh', translatePrompt(promptText)) },
            }, copied === 'zh' ? t('copied') : t('copyZh'))),
          h('p', { className: 'aw-text aw-zhText' },
            translatePrompt(promptText) === '' ? t('noPrompt') : translatePrompt(promptText))),
        h('div', { className: 'aw-field' },
          h('div', { className: 'aw-fieldHead' },
            h('span', { className: 'aw-label' }, t('negative')),
            h('span', { className: 'aw-spacer' }),
            h('button', {
              type: 'button',
              className: 'aw-button',
              disabled: negativeText === '',
              'data-done': copied === 'negative' ? 'true' : 'false',
              onClick: () => { onCopy('negative', negativeText) },
            }, copied === 'negative' ? t('copied') : t('copyNegative'))),
          h('textarea', {
            className: negativeText === '' ? 'aw-text aw-textShort aw-textEmpty' : 'aw-text aw-textShort',
            spellCheck: false,
            value: negativeText === '' ? t('noNegative') : negativeText,
            'aria-label': t('negative'),
            onChange: (event) => { onEditNegative(event.target.value) },
          })),
        h('div', { className: 'aw-field' },
          h('div', { className: 'aw-fieldHead' },
            h('span', { className: 'aw-label' }, t('tags'))),
          item.tags.length === 0
            ? h('span', { className: 'aw-textEmpty' }, t('noTags'))
            : h('div', { className: 'aw-tags' }, item.tags.map(tag => h('button', {
              key: tag,
              type: 'button',
              className: 'aw-tag',
              title: t('searchTag', { tag }),
              onClick: () => { onSearchTag(tag) },
            }, tag)))),
        h('div', { className: 'aw-field' },
          h('div', { className: 'aw-fieldHead' }, h('span', { className: 'aw-label' }, t('details'))),
          h('div', { className: 'aw-info' },
            h('span', null, `${t('sourceFile')}: ${item.source}`),
            item.file !== '' ? h('span', null, `file: ${item.file}`) : null)),
        loraOptions.length > 0 && h('div', { className: 'aw-field' },
          h('div', { className: 'aw-fieldHead' },
            h('span', { className: 'aw-label' }, t('loraLabel')),
            h('span', { className: 'aw-spacer' }),
            h('span', { className: 'aw-rangeValue' }, strength.toFixed(2))),
          h('select', {
            className: 'aw-select',
            value: currentLora,
            'aria-label': t('loraLabel'),
            onChange: (event) => { onLora(event.target.value) },
          }, loraOptions.map(name => h('option', { key: name, value: name }, name))),
          h('div', { className: 'aw-fieldHead', style: { marginTop: '8px' } },
            h('span', { className: 'aw-label' }, t('triggerLabel'))),
          h('input', {
            className: 'aw-input',
            type: 'text',
            value: triggerValue,
            placeholder: t('triggerPlaceholder'),
            'aria-label': t('triggerLabel'),
            onChange: (event) => { onTrigger(event.target.value) },
          }),
          h('div', { className: 'aw-range' },
            h('span', { className: 'aw-label' }, t('strengthLabel')),
            h('input', {
              type: 'range',
              min: 0.2,
              max: 1.4,
              step: 0.05,
              value: strength,
              'aria-label': t('strengthLabel'),
              onChange: (event) => { onStrength(Number(event.target.value)) },
            }))),
          h('label', { className: 'aw-check' },
            h('input', {
              type: 'checkbox',
              checked: reference === true,
              onChange: (event) => { onReference(event.target.checked) },
            }),
            h('span', null, t('referenceLabel'))),
          reference === true ? h('div', { className: 'aw-range' },
            h('span', { className: 'aw-label' }, t('referenceWeight')),
            h('input', {
              type: 'range',
              min: 0.1,
              max: 1.2,
              step: 0.05,
              value: referenceWeight,
              'aria-label': t('referenceWeight'),
              onChange: (event) => { onReferenceWeight(Number(event.target.value)) },
            })) : null,
        h('div', { className: 'aw-field' },
          h('div', { className: 'aw-fieldHead' },
            h('span', { className: 'aw-label' }, t('countLabel')),
            h('span', { className: 'aw-spacer' }),
            h('span', { className: 'aw-rangeValue' }, String(count))),
          h('div', { className: 'aw-chips' },
            [1, 2, 3, 4].map(value => h('button', {
              key: value,
              type: 'button',
              className: 'aw-chip',
              'aria-pressed': count === value ? 'true' : 'false',
              onClick: () => { onCount(value) },
            }, String(value))),
            h('input', {
              className: 'aw-input aw-countInput',
              type: 'number',
              min: 1,
              max: 16,
              step: 1,
              value: count,
              'aria-label': t('countLabel'),
              onChange: (event) => {
                const next = Number(event.target.value)
                if (Number.isFinite(next)) onCount(Math.min(16, Math.max(1, Math.trunc(next))))
              },
            })),
          h('div', { className: 'aw-fieldHead', style: { marginTop: '10px' } },
            h('span', { className: 'aw-label' }, t('seedLabel')),
            h('span', { className: 'aw-spacer' })),
          h('div', { className: 'aw-range' },
            h('input', {
              className: 'aw-input',
              type: 'number',
              min: 0,
              step: 1,
              value: seed,
              placeholder: t('seedRandom'),
              'aria-label': t('seedLabel'),
              onChange: (event) => { onSeed(event.target.value) },
            }),
            h('button', {
              type: 'button',
              className: 'aw-button',
              title: t('seedRoll'),
              onClick: () => {
                onSeed(String(Math.floor(Math.random() * 2147483647)))
                onSeedLock(true)
              },
            }, t('seedRandom')),
            h('label', { className: 'aw-check' },
              h('input', {
                type: 'checkbox',
                checked: seedLock,
                onChange: (event) => { onSeedLock(event.target.checked) },
              }),
              h('span', null, t('seedLock'))))),
        h('div', { className: 'aw-panelActions' },
          h('button', {
            type: 'button',
            className: 'aw-button aw-buttonPrimary',
            disabled: run.status === 'running' || promptText === '',
            onClick: onGenerate,
          }, run.status === 'running' ? t('generating') : t('regenerate')),
          h('span', {
            className: 'aw-genStatus',
            'data-error': run.status === 'error' ? 'true' : 'false',
          },
          h('span', {
            className: 'aw-dotLive',
            'data-off': comfy.reachable ? 'false' : 'true',
          }),
          h('span', null,
            run.status === 'running'
              ? `${t('generating')}${active !== null
                ? ` · ${String(Math.max(1, Math.round(active.elapsedMs / 1000)))}s`
                : ''}${active !== null && active.position !== null
                ? ` · ${t('queuePosition', { position: active.position })}`
                : ''}`
              : run.status === 'error'
                ? run.error
                : comfy.status !== 'ready'
                  ? t('loading')
                  : comfy.reachable
                    ? t('comfyReady', { lora: currentLora })
                    : t('comfyOffline', { url: comfy.comfyUrl === '' ? '127.0.0.1:8188' : comfy.comfyUrl }))),
          h('button', {
            type: 'button',
            className: 'aw-button',
            disabled: promptText === '',
            'data-done': copied === 'prompt' ? 'true' : 'false',
            onClick: () => { onCopy('prompt', promptText) },
          }, copied === 'prompt' ? t('copied') : t('copyPrompt')),
          h('button', {
            type: 'button',
            className: 'aw-button',
            'aria-pressed': favorite ? 'true' : 'false',
            onClick: () => { onToggleFavorite(item.id) },
          }, h(StarGlyph, { size: 14, filled: favorite }),
          h('span', null, favorite ? t('favoriteRemove') : t('favoriteAdd')))),
        results.length > 0 && h('div', { className: 'aw-field' },
          h('div', { className: 'aw-fieldHead' },
            h('span', { className: 'aw-label' }, t('sessionResults')),
            h('span', { className: 'aw-spacer' }),
            h('span', { className: 'aw-badge' }, String(results.length))),
          h('div', { className: 'aw-results' }, results.map(result => h('div', {
            key: result.key,
            className: 'aw-resultItem',
          },
          h('button', {
            type: 'button',
            className: 'aw-resultThumb',
            'aria-current': result.filename === activeFile ? 'true' : 'false',
            title: result.seed === null ? result.filename : `${result.filename} · seed ${String(result.seed)}`,
            onClick: () => { onPickFile(result.filename) },
          }, h(PreviewImage, { src: outputImageUrl(result), alt: result.filename, t })),
          result.generationId !== undefined && h('button', {
            type: 'button',
            className: 'aw-resultDelete',
            title: t('deleteRecord'),
            'aria-label': t('deleteRecord'),
            onClick: (event) => { event.stopPropagation(); onDeleteResult(result) },
          }, h(CloseGlyph, { size: 10 })))))))
    }

    /** The workbench page occupying the main area. */
    function Workbench({ t, onClose }) {
      const [preferences, setPreferences] = useState(readPreferences)
      const [records, setRecords] = useState({ status: 'loading', items: [], error: '', readAt: null, sourceKind: 'table' })
      const [copied, setCopied] = useState('')
      const [zoomed, setZoomed] = useState(false)
      const [comfy, setComfy] = useState({ status: 'checking', reachable: false, comfyUrl: '', lora: '', loras: [], trigger: '' })
      const activeLora = preferences.lora === '' ? comfy.lora : preferences.lora
      const activeTrigger = preferences.trigger !== null && preferences.trigger !== ''
        ? preferences.trigger
        : triggerForLora(activeLora, comfy.lora, comfy.trigger)

      const [run, setRun] = useState({ status: 'idle', error: '', images: [], at: 0, forId: '' })
      const [active, setActive] = useState(null)

      useEffect(() => {
        if (run.status !== 'running') {
          setActive(null)
          return undefined
        }
        let cancelled = false
        const tick = () => {
          fetch(`${ROUTE}/active`, { cache: 'no-store' })
            .then(response => response.json())
            .then((payload) => {
              if (!cancelled) setActive(payload?.active ?? null)
            })
            .catch(() => {})
        }
        tick()
        const timer = window.setInterval(tick, 1500)
        return () => {
          cancelled = true
          window.clearInterval(timer)
        }
      }, [run.status])
      const [sessionItems, setSessionItems] = useState([])
      const [viewingFile, setViewingFile] = useState('')
      const [viewerIndex, setViewerIndex] = useState(null)
      const viewerRef = useRef(null)
      const [fullscreen, setFullscreen] = useState(false)

      useEffect(() => {
        const onChange = () => { setFullscreen(document.fullscreenElement !== null) }
        document.addEventListener('fullscreenchange', onChange)
        return () => { document.removeEventListener('fullscreenchange', onChange) }
      }, [])

      const [history, setHistory] = useState({ recordKey: '', status: 'idle', items: [] })
      const [historyTick, setHistoryTick] = useState(0)
      const [showResult, setShowResult] = useState(true)
      const [outputs, setOutputs] = useState({ status: 'idle', items: [], error: '' })
      const outputLoraChoices = useMemo(
        () => [...new Set(outputs.items
          .map(item => item.lora)
          .filter(name => typeof name === 'string' && name !== ''))].sort(),
        [outputs.items],
      )
      const [picked, setPicked] = useState(null)
      const [outputZoom, setOutputZoom] = useState(false)
      const [outputOnlyCurrent, setOutputOnlyCurrent] = useState(false)
      const [outputQuery, setOutputQuery] = useState('')
      const [outputSort, setOutputSort] = useState('new')
      const [outputLora, setOutputLora] = useState('')
      const [outputFavoritesOnly, setOutputFavoritesOnly] = useState(false)
      const [bulkMode, setBulkMode] = useState(false)
      const [bulkKeys, setBulkKeys] = useState([])
      const [dataset, setDataset] = useState({ status: 'idle', folders: [], root: '' })
      const [version, setVersion] = useState({ id: '', status: 'idle', items: [], error: '' })
      const [pickedImage, setPickedImage] = useState(null)
      const [compare, setCompare] = useState({ status: 'idle', error: '', item: null, result: null, seed: null })
      const [story, setStory] = useState(readStory)
      const [storyRunning, setStoryRunning] = useState(false)
      const [storyProgress, setStoryProgress] = useState(0)
      const [storyZoom, setStoryZoom] = useState(null)
      const [storyBusy, setStoryBusy] = useState(false)
      const [storyError, setStoryError] = useState('')
      const [library, setLibrary] = useState([])
      const [storyFavOnly, setStoryFavOnly] = useState(false)
      const [customWord, setCustomWord] = useState('')
      const [presets, setPresets] = useState(readPresets)
      const [favoriteImages, setFavoriteImages] = useState([])
      const [pickedFavorite, setPickedFavorite] = useState(null)
      const [panelWidth, setPanelWidth] = useState(() => preferences.detailWidth ?? 352)
      const panelWidthRef = useRef(panelWidth)
      const [trash, setTrash] = useState({ status: 'idle', items: [], error: '' })
      const [pickedTrash, setPickedTrash] = useState(null)
      const request = useRef(null)
      const copyTimer = useRef(null)
      const [sources, setSources] = useState([])

      const refresh = useCallback(() => {
        if (request.current !== null) request.current.abort()
        const controller = new AbortController()
        request.current = controller
        setRecords(previous => ({ ...previous, status: 'loading', error: '', items: [] }))
        fetch(`${ROUTE}/items?source=${encodeURIComponent(preferences.source)}`, {
          signal: controller.signal,
          cache: 'no-store',
          headers: { accept: 'application/json' },
        }).then(async (response) => {
          if (!response.ok) throw new Error(`${String(response.status)} ${response.statusText}`.trim())
          const payload = await response.json()
          if (controller.signal.aborted) return
          setRecords({
            status: 'ready',
            items: Array.isArray(payload.items)
              ? payload.items.filter(entry => entry !== null && typeof entry === 'object' && typeof entry.id === 'string')
              : [],
            error: '',
            readAt: typeof payload.readAt === 'string' ? payload.readAt : null,
            sourceKind: payload?.source?.kind === 'dataset' || payload?.source?.kind === 'raw'
              ? payload.source.kind
              : 'table',
          })
        }).catch((error) => {
          if (controller.signal.aborted) return
          setRecords(previous => ({
            ...previous,
            status: 'error',
            error: error instanceof Error ? error.message : String(error),
          }))
        })
      }, [preferences.source])

      useEffect(() => {
        refresh()
        return () => {
          if (request.current !== null) request.current.abort()
        }
      }, [refresh])

      useEffect(() => {
        let alive = true
        fetch(`${ROUTE}/status`, { cache: 'no-store', headers: { accept: 'application/json' } })
          .then(async (response) => {
            if (!response.ok) throw new Error(`${String(response.status)} ${response.statusText}`.trim())
            return response.json()
          })
          .then((payload) => {
            if (!alive) return
            setComfy({
              status: 'ready',
              reachable: payload !== null && typeof payload === 'object' && payload.reachable === true,
              comfyUrl: typeof payload?.comfyUrl === 'string' ? payload.comfyUrl : '',
              lora: typeof payload?.lora === 'string' ? payload.lora : '',
              loras: Array.isArray(payload?.loras) ? payload.loras.filter(name => typeof name === 'string') : [],
              trigger: typeof payload?.trigger === 'string' ? payload.trigger : '',
            })
          })
          .catch(() => {
            if (alive) setComfy({ status: 'ready', reachable: false, comfyUrl: '', lora: '', loras: [], trigger: '' })
          })
        return () => { alive = false }
      }, [])

      useEffect(() => {
        let alive = true
        fetch(`${ROUTE}/sources`, { cache: 'no-store', headers: { accept: 'application/json' } })
          .then(async (response) => {
            if (!response.ok) throw new Error(`${String(response.status)} ${response.statusText}`.trim())
            return response.json()
          })
          .then((payload) => {
            if (alive) setSources(Array.isArray(payload?.sources) ? payload.sources : [])
          })
          .catch(() => {
            if (alive) setSources([])
          })
        return () => { alive = false }
      }, [])

      const loadOutputs = useCallback(() => {
        setOutputs(previous => ({ ...previous, status: 'loading', error: '' }))
        fetch(`${ROUTE}/outputs`, { cache: 'no-store', headers: { accept: 'application/json' } })
          .then(async (response) => {
            if (!response.ok) throw new Error(`${String(response.status)} ${response.statusText}`.trim())
            return response.json()
          })
          .then((payload) => {
            setOutputs({
              status: 'ready',
              items: Array.isArray(payload?.items) ? payload.items.filter(item => item !== null && typeof item === 'object') : [],
              error: '',
            })
          })
          .catch((error) => {
            setOutputs({ status: 'error', items: [], error: error instanceof Error ? error.message : String(error) })
          })
      }, [])

      const loadLibrary = useCallback(() => {
        fetch(`${ROUTE}/scripts`, { cache: 'no-store', headers: { accept: 'application/json' } })
          .then(response => response.json())
          .then((payload) => {
            if (Array.isArray(payload?.scripts)) setLibrary(payload.scripts)
          })
          .catch(() => {})
      }, [])

      const loadFavorites = useCallback(() => {
        fetch(`${ROUTE}/favorites`, { cache: 'no-store', headers: { accept: 'application/json' } })
          .then(response => response.json())
          .then((payload) => {
            if (Array.isArray(payload?.favorites)) setFavoriteImages(payload.favorites)
          })
          .catch(() => {})
      }, [])

      useEffect(() => { loadFavorites() }, [loadFavorites])

      const loadTrash = useCallback(() => {
        setTrash(previous => ({ ...previous, status: 'loading', error: '' }))
        fetch(`${ROUTE}/trash`, { cache: 'no-store', headers: { accept: 'application/json' } })
          .then(async (response) => {
            if (!response.ok) throw new Error(`${String(response.status)} ${response.statusText}`.trim())
            return response.json()
          })
          .then((payload) => {
            setTrash({ status: 'done', items: Array.isArray(payload?.items) ? payload.items : [], error: '' })
          })
          .catch((error) => {
            setTrash({ status: 'error', items: [], error: error instanceof Error ? error.message : String(error) })
          })
      }, [])

      useEffect(() => {
        if (preferences.tab === 'trash') loadTrash()
      }, [preferences.tab, loadTrash])

      /** Ask the Host to open the selected data source in Explorer. */
      const revealSource = useCallback((source) => {
        fetch(`${ROUTE}/reveal`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ source }),
        }).catch(() => {})
      }, [])

      /** Fullscreen the preview image inside the panel that hosts the button. */
      const fullscreenPanel = (event) => {
        const panel = event.currentTarget.closest('.aw-panel')
        const img = panel === null ? null : panel.querySelector('img')
        toggleFullscreen(img ?? panel)
      }

      /** Fullscreen the canvas stage image. */
      const fullscreenStage = () => {
        const stage = document.querySelector('.aw-canvas .aw-stage img')
        toggleFullscreen(stage ?? document.querySelector('.aw-canvas .aw-stage'))
      }

      /** Add or remove one image in the favorites library. */
      const toggleFavoriteEntry = useCallback(async (entry) => {
        if (typeof entry.filename !== 'string' || entry.filename === '') return
        const key = `${entry.dir ?? ''}/${entry.subfolder ?? ''}/${entry.filename}`
        const existing = favoriteImages.find(item => `${item.dir}/${item.subfolder}/${item.filename}` === key)
        const tempId = -Date.now()
        if (existing === undefined) {
          setFavoriteImages(previous => [{
            id: tempId,
            dir: entry.dir ?? '',
            subfolder: entry.subfolder ?? '',
            filename: entry.filename,
            prompt: entry.prompt ?? '',
            negative: entry.negative ?? '',
            lora: entry.lora ?? '',
            strength: typeof entry.strength === 'number' ? entry.strength : null,
            seed: typeof entry.seed === 'number' ? entry.seed : null,
            recordKey: entry.recordKey ?? null,
            source: entry.source ?? null,
            createdAt: new Date().toISOString(),
          }, ...previous])
        } else {
          setFavoriteImages(previous => previous.filter(item => item.id !== existing.id))
        }
        try {
          const response = await fetch(existing === undefined ? `${ROUTE}/favorite-add` : `${ROUTE}/favorite-remove`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(existing === undefined ? entry : { id: existing.id }),
          })
          if (existing === undefined) {
            const payload = await response.json().catch(() => ({}))
            if (Number.isFinite(payload?.id)) {
              setFavoriteImages(previous => previous.map(item => (
                item.id === tempId ? { ...item, id: payload.id } : item)))
            }
          }
        } catch {
          loadFavorites()
        }
      }, [favoriteImages, loadFavorites])

      useEffect(() => { loadLibrary() }, [loadLibrary])

      const pickOutput = useCallback((item) => {
        const key = `${item.dir}/${item.subfolder}/${item.filename}`
        setPicked({ key, item, status: 'loading', meta: null })
        const query = `dir=${encodeURIComponent(item.dir)}&subfolder=${encodeURIComponent(item.subfolder)}&filename=${encodeURIComponent(item.filename)}`
        fetch(`${ROUTE}/output-meta?${query}`, { cache: 'no-store', headers: { accept: 'application/json' } })
          .then(async (response) => {
            if (!response.ok) throw new Error(`${String(response.status)} ${response.statusText}`.trim())
            return response.json()
          })
          .then((payload) => {
            setPicked(previous => (previous !== null && previous.key === key
              ? { ...previous, status: 'ready', meta: payload === null ? null : (payload.meta ?? null) }
              : previous))
          })
          .catch(() => {
            setPicked(previous => (previous !== null && previous.key === key
              ? { ...previous, status: 'error', meta: null }
              : previous))
          })
      }, [])

      const loadDataset = useCallback(() => {
        setDataset(previous => ({ ...previous, status: 'loading' }))
        fetch(`${ROUTE}/dataset`, { cache: 'no-store', headers: { accept: 'application/json' } })
          .then(async (response) => {
            if (!response.ok) throw new Error(`${String(response.status)} ${response.statusText}`.trim())
            return response.json()
          })
          .then((payload) => {
            setDataset({
              status: 'ready',
              root: typeof payload?.root === 'string' ? payload.root : '',
              folders: Array.isArray(payload?.folders) ? payload.folders : [],
            })
          })
          .catch(() => {
            setDataset(previous => ({ ...previous, status: 'error' }))
          })
      }, [])

      const openVersion = useCallback((id) => {
        setVersion({ id, status: 'loading', items: [], error: '' })
        setPickedImage(null)
        fetch(`${ROUTE}/items?source=${encodeURIComponent(`dataset:${id}`)}`, { cache: 'no-store', headers: { accept: 'application/json' } })
          .then(async (response) => {
            if (!response.ok) throw new Error(`${String(response.status)} ${response.statusText}`.trim())
            return response.json()
          })
          .then((payload) => {
            const items = Array.isArray(payload?.items)
              ? payload.items.map(item => ({
                path: item.id,
                name: item.file,
                caption: item.prompt,
                width: item.width,
                height: item.height,
                imageUrl: item.imageUrl,
              }))
              : []
            setVersion({ id, status: 'ready', items, error: '' })
            if (items.length > 0) setPickedImage(items[0])
          })
          .catch((error) => {
            setVersion({
              id,
              status: 'error',
              items: [],
              error: error instanceof Error ? error.message : String(error),
            })
          })
      }, [])

      useEffect(() => { writePreferences(preferences) }, [preferences])
      useEffect(() => { writeStory(story) }, [story])

      /** Mirror the storyboard to the host so the workbench can list it. */
      useEffect(() => {
        if (story.id === '') return
        const timer = setTimeout(() => {
          fetch(`${ROUTE}/script-save`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ script: story }),
          }).then(() => fetch(`${ROUTE}/sources`))
            .then(response => response.json())
            .then((payload) => {
              if (Array.isArray(payload?.sources)) setSources(payload.sources)
            })
            .catch(() => {})
          fetch(`${ROUTE}/scripts`, { cache: 'no-store' })
            .then(response => response.json())
            .then((payload) => {
              if (Array.isArray(payload?.scripts)) setLibrary(payload.scripts)
            })
            .catch(() => {})
        }, 700)
        return () => clearTimeout(timer)
      }, [story])

      useEffect(() => () => {
        if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
      }, [])

      const rating = RATING_VALUES.includes(preferences.rating) ? preferences.rating : 'all'
      const query = typeof preferences.query === 'string' ? preferences.query : ''
      const tab = TABS.includes(preferences.tab) ? preferences.tab : 'board'
      const favorites = useMemo(() => new Set(preferences.favorites), [preferences.favorites])
      const terms = useMemo(
        () => query.trim().toLowerCase().split(/\s+/u).filter(term => term !== ''),
        [query],
      )

      const visible = useMemo(() => records.items.filter((item) => {
        if (rating !== 'all' && item.rating !== rating) return false
        if (terms.length === 0) return true
        const tags = Array.isArray(item.tags) ? item.tags.join('\n') : ''
        const haystack = `${String(item.prompt ?? '')}\n${tags}`.toLowerCase()
        return terms.every(term => haystack.includes(term))
      }), [records.items, rating, terms])

      const shown = useMemo(
        () => (tab === 'favorites' ? visible.filter(item => favorites.has(item.id)) : visible),
        [visible, favorites, tab],
      )
      const [listLimit, setListLimit] = useState(150)
      useEffect(() => { setListLimit(150) }, [records.items])
      const shownPage = shown.slice(0, listLimit)
      const moreCount = shown.length - shownPage.length

      const selected = useMemo(() => {
        if (shown.length === 0) return null
        const found = shown.find(item => item.id === preferences.selectedId)
        return found === undefined ? shown[0] : found
      }, [shown, preferences.selectedId])

      /** Keep the stored selection on a record the current filters show. */
      useEffect(() => {
        if (outputs.status !== 'idle') return
        loadOutputs()
      }, [outputs.status, loadOutputs])

      useEffect(() => {
        if (preferences.tab !== 'dataset' || dataset.status !== 'idle') return
        loadDataset()
      }, [preferences.tab, dataset.status, loadDataset])

      useEffect(() => {
        if (selected === null || preferences.selectedId === selected.id) return
        setPreferences(previous => ({ ...previous, selectedId: selected.id }))
      }, [selected, preferences.selectedId])

      /** Load the recorded generations of the selected record. */
      const selectedKey = selected === null ? '' : selected.id
      useEffect(() => {
        if (selectedKey === '') {
          setHistory({ recordKey: '', status: 'idle', items: [] })
          return
        }
        let alive = true
        fetch(`${ROUTE}/history?record=${encodeURIComponent(selectedKey)}&limit=30`, {
          cache: 'no-store',
          headers: { accept: 'application/json' },
        })
          .then(async (response) => {
            if (!response.ok) throw new Error(`${String(response.status)} ${response.statusText}`.trim())
            return response.json()
          })
          .then((payload) => {
            if (!alive) return
            setHistory({
              recordKey: selectedKey,
              status: 'ready',
              items: Array.isArray(payload?.records) ? payload.records : [],
            })
          })
          .catch(() => {
            if (alive) setHistory({ recordKey: selectedKey, status: 'error', items: [] })
          })
        return () => { alive = false }
      }, [selectedKey, historyTick])

      const step = useCallback((delta) => {
        if (shown.length === 0) return
        const anchor = selected === null ? -1 : shown.findIndex(item => item.id === selected.id)
        const index = (anchor + delta + shown.length) % shown.length
        setPreferences(previous => ({ ...previous, selectedId: shown[index].id }))
      }, [shown, selected])

      const toggleFavorite = useCallback((id) => {
        setPreferences((previous) => {
          const has = previous.favorites.includes(id)
          return {
            ...previous,
            favorites: has
              ? previous.favorites.filter(entry => entry !== id)
              : [...previous.favorites, id],
          }
        })
      }, [])

      const handleCopy = useCallback((key, text) => {
        void copyText(text).then((ok) => {
          setCopied(ok ? key : `${key}:failed`)
          if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
          copyTimer.current = window.setTimeout(() => { setCopied('') }, 1600)
        })
      }, [])

      const generate = useCallback(() => {
        if (selected === null || run.status === 'running') return
        const item = selected
        const edit = preferences.edited[item.id] ?? {}
        const prompt = typeof edit.prompt === 'string' ? edit.prompt : item.prompt
        const negative = typeof edit.negative === 'string' ? edit.negative : item.negative
        const request = {
          id: item.id,
          prompt,
          negative,
          width: item.width,
          height: item.height,
          lora: preferences.lora,
          strength: preferences.strength,
          trigger: activeTrigger,
          reference: preferences.reference,
          referenceWeight: preferences.referenceWeight,
          count: preferences.count,
        }
        const lockedSeed = Number(preferences.seed)
        if (preferences.seedLock && Number.isFinite(lockedSeed)) request.seed = lockedSeed
        setRun(previous => ({ ...previous, status: 'running', error: '' }))
        fetch(`${ROUTE}/generate`, {
          method: 'POST',
          cache: 'no-store',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(request),
        }).then(async (response) => {
          const payload = await response.json().catch(() => ({}))
          if (!response.ok || typeof payload?.error === 'string') {
            throw new Error(typeof payload?.error === 'string' ? payload.error : `${String(response.status)} ${response.statusText}`.trim())
          }
          const images = Array.isArray(payload.images) ? payload.images : []
          if (images.length === 0) throw new Error('ComfyUI 没有返回图片')
          const at = Date.now()
          const created = images.map(image => ({
            key: `${image.filename}|${image.subfolder}|${String(at)}`,
            filename: image.filename,
            subfolder: image.subfolder,
            type: image.type,
            recordId: item.id,
            generationId: Number.isFinite(payload.generationId) ? payload.generationId : undefined,
            at,
            seed: typeof payload.seed === 'number' ? payload.seed : null,
            lora: preferences.lora === '' ? comfy.lora : preferences.lora,
            strength: preferences.strength,
            width: frameSize(item.width, item.height).width,
            height: frameSize(item.width, item.height).height,
          }))
          setSessionItems(previous => [...previous, ...created])
          setViewingFile(created[0].filename)
          setRun(previous => ({ ...previous, status: 'done', error: '' }))
          setShowResult(true)
          if (preferences.seedLock) {
            setPreferences(previous => ({
              ...previous,
              seed: String(Math.floor(Math.random() * 2147483647)),
            }))
          }
          setHistoryTick(value => value + 1)
          loadOutputs()
          if (preferences.source.startsWith('script:')) refresh()
        }).catch((error) => {
          setRun(previous => ({
            ...previous,
            status: 'error',
            error: error instanceof Error ? error.message : String(error),
          }))
        })
      }, [selected, run.status, preferences.edited, preferences.lora, preferences.strength, preferences.trigger, preferences.count, preferences.seed, preferences.seedLock, preferences.source, comfy.trigger, comfy.lora, activeTrigger, loadOutputs, refresh])

      const searchTag = useCallback((tag) => {
        setPreferences(previous => ({ ...previous, query: tag, tab: 'board' }))
      }, [])

      /**
       * Drop one recorded run from the history and delete its image files.
       */
      const deleteResult = useCallback((result) => {
        if (result.generationId === undefined) return
        fetch(`${ROUTE}/history-delete`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: result.generationId }),
        }).then(async (response) => {
          if (!response.ok) throw new Error(`${String(response.status)}`)
          setSessionItems(previous => previous.filter(item => !(
            item.recordId === result.recordId && item.filename === result.filename)))
          setHistory(previous => ({
            ...previous,
            items: previous.items.filter(record => record.id !== result.generationId),
          }))
          if (viewingFile === result.filename) setViewingFile('')
        }).catch(() => {})
      }, [viewingFile])

      /**
       * Sample one training image's caption and open it beside the reference.
       * @param item - the dataset image (with its caption).
       */
      const runCompare = useCallback((item) => {
        if (item === null || item.caption === '') return
        setCompare({ status: 'running', error: '', item, result: null, seed: null })
        fetch(`${ROUTE}/generate`, {
          method: 'POST',
          cache: 'no-store',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({
            id: item.path,
            prompt: item.caption,
            negative: '',
            width: item.width,
            height: item.height,
            lora: preferences.lora,
            strength: preferences.strength,
            trigger: activeTrigger,
          }),
        }).then(async (response) => {
          const payload = await response.json().catch(() => ({}))
          if (!response.ok || typeof payload?.error === 'string') {
            throw new Error(typeof payload?.error === 'string' ? payload.error : `${String(response.status)} ${response.statusText}`.trim())
          }
          const first = Array.isArray(payload.images) ? payload.images[0] : undefined
          if (first === undefined) throw new Error('ComfyUI 没有返回图片')
          setCompare({
            status: 'done',
            error: '',
            item,
            seed: typeof payload.seed === 'number' ? payload.seed : null,
            result: { filename: first.filename, subfolder: first.subfolder, type: first.type, at: Date.now() },
          })
          setHistoryTick(value => value + 1)
          loadOutputs()
        }).catch((error) => {
          setCompare({
            status: 'error',
            error: error instanceof Error ? error.message : String(error),
            item,
            result: null,
            seed: null,
          })
        })
      }, [preferences.lora, preferences.strength, preferences.trigger, comfy.trigger, activeTrigger, loadOutputs])

      /** Effective LoRA settings for the storyboard: its own, else the workbench's. */
      const storyLora = story.lora === ''
        ? (preferences.lora === '' ? comfy.lora : preferences.lora)
        : story.lora
      const storyStrength = typeof story.strength === 'number' ? story.strength : preferences.strength
      const currentStoryLora = comfy.loras.includes(storyLora)
        ? storyLora
        : (comfy.loras.includes(comfy.lora) ? comfy.lora : (comfy.loras[0] ?? storyLora))
      const storyTrigger = story.trigger === null || story.trigger === undefined
        ? triggerForLora(currentStoryLora, comfy.lora, comfy.trigger)
        : story.trigger

      /** One prompt from one script line, with trigger and shared prefix. */
      /** Compose the final prompt: trigger, shared prefix, then the scene tags. */
      const composePrompt = useCallback((tags) => {
        const text = typeof tags === 'string' ? tags : ''
        const parts = []
        const trigger = typeof storyTrigger === 'string' ? storyTrigger.trim() : ''
        if (trigger !== '' && !text.toLowerCase().includes(trigger.toLowerCase())) parts.push(trigger)
        if (story.prefix.trim() !== '') parts.push(story.prefix.trim())
        const fixed = story.keywords
          .filter(word => FIXED_GROUPS.has((STORY_KEYWORD_GROUPS.find(group => group.words.includes(word)) ?? {}).id))
          .flatMap(word => String(SCENE_ZH[word] ?? word).split(',').map(tag => tag.trim()))
          .filter(tag => tag !== '' && !text.toLowerCase().includes(tag.toLowerCase()))
        for (const tag of new Set(fixed)) parts.push(tag)
        if (text !== '') parts.push(text)
        return parts.join(', ')
      }, [storyTrigger, story.prefix, story.keywords])

      const buildScenePrompt = useCallback((line) => {
        return composePrompt(sceneToPrompt(line))
      }, [composePrompt])

      /** Rebuild scene prompts when the trigger or shared prefix changes. */
      useEffect(() => {
        setStory((previous) => {
          let changed = false
          const scenes = previous.scenes.map((scene) => {
            if (typeof scene.tags !== 'string') return scene
            const prompt = composePrompt(scene.tags)
            if (prompt === scene.prompt) return scene
            changed = true
            return { ...scene, prompt }
          })
          return changed ? { ...previous, scenes } : previous
        })
      }, [composePrompt])

      /** Sample one storyboard line and return its scene patch. */
      const sampleScene = useCallback(async (scene, index, scriptId) => {
        try {
          const response = await fetch(`${ROUTE}/generate`, {
            method: 'POST',
            cache: 'no-store',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
              id: scriptId === '' ? `story-${Date.now()}-${String(index)}` : `script:${scriptId}:${String(index)}`,
              prompt: scene.prompt,
              negative: '',
              width: 832,
              height: 1216,
              lora: currentStoryLora,
              strength: storyStrength,
              trigger: storyTrigger,
              count: 1,
            }),
          })
          const payload = await response.json().catch(() => ({}))
          if (!response.ok || typeof payload?.error === 'string') {
            throw new Error(typeof payload?.error === 'string' ? payload.error : `${String(response.status)} ${response.statusText}`.trim())
          }
          const image = Array.isArray(payload.images) ? payload.images[0] : undefined
          if (image === undefined) throw new Error('ComfyUI 没有返回图片')
          const raw = String(image.subfolder ?? '').replace(/\\/gu, '/')
          const first = raw.split('/')[0]
          const dir = first === 'annerose-workbench' || first === 'annerose' ? first : ''
          const subfolder = dir === '' ? raw : raw.slice(dir.length + 1)
          return {
            ...scene,
            status: 'done',
            filename: image.filename,
            dir,
            subfolder,
            type: image.type,
            seed: typeof payload.seed === 'number' ? payload.seed : null,
            error: '',
          }
        } catch (error) {
          return { ...scene, status: 'error', error: error instanceof Error ? error.message : String(error) }
        }
      }, [currentStoryLora, storyStrength, storyTrigger])

      const runStory = useCallback(async () => {
        if (storyRunning) return
        const lines = story.text.split('\n').map(line => line.trim()).filter(line => line !== '')
        if (lines.length === 0) return
        const scriptId = story.id === '' ? `s${Date.now().toString(36)}` : story.id
        const scenes = lines.map((line, index) => ({
          index,
          source: line,
          prompt: buildScenePrompt(line),
          tags: sceneToPrompt(line),
          status: 'idle',
          filename: '',
          subfolder: '',
          type: 'output',
          seed: null,
        }))
        setStory(previous => ({ ...previous, id: scriptId, scenes }))
        setStoryRunning(true)
        setStoryProgress(0)
        for (let index = 0; index < scenes.length; index += 1) {
          scenes[index] = await sampleScene(scenes[index], index, scriptId)
          setStory(previous => ({ ...previous, scenes: [...scenes] }))
          setStoryProgress(index + 1)
        }
        setStoryRunning(false)
      }, [story.text, story.id, storyRunning, sampleScene, buildScenePrompt])

      /** Re-derive the prompt list from the script without generating. */
      const parseStory = useCallback(() => {
        const lines = story.text.split('\n').map(line => line.trim()).filter(line => line !== '')
        const scenes = lines.map((line, index) => ({
          index,
          source: line,
          prompt: buildScenePrompt(line),
          tags: sceneToPrompt(line),
          status: 'idle',
          filename: '',
          subfolder: '',
          type: 'output',
          seed: null,
        }))
        setStory(previous => ({ ...previous, scenes }))
      }, [story.text, buildScenePrompt])

      /** Edit one derived prompt by hand. */
      const setScenePrompt = useCallback((index, value) => {
        setStory(previous => ({
          ...previous,
          scenes: previous.scenes.map((scene, at) => (at === index ? { ...scene, prompt: value } : scene)),
        }))
      }, [])

      /** Star or unstar one storyboard shot. */
      const toggleSceneFavorite = useCallback((index) => {
        setStory(previous => ({
          ...previous,
          scenes: previous.scenes.map((scene, at) => (at === index
            ? { ...scene, favorite: scene.favorite !== true }
            : scene)),
        }))
      }, [])

      /** Toggle one keyword in the current script. */
      const toggleKeyword = useCallback((word) => {
        setStory((previous) => ({
          ...previous,
          keywords: previous.keywords.includes(word)
            ? previous.keywords.filter(entry => entry !== word)
            : [...previous.keywords, word],
        }))
      }, [])

      /** Add a keyword the palette does not list. */
      const addCustomKeyword = useCallback(() => {
        const word = customWord.trim()
        if (word === '') return
        setStory((previous) => ({
          ...previous,
          keywords: previous.keywords.includes(word) ? previous.keywords : [...previous.keywords, word],
        }))
        setCustomWord('')
      }, [customWord])

      /** Roll one keyword from every group (two for the act). */
      const randomizeKeywords = useCallback(() => {
        const pick = list => list[Math.floor(Math.random() * list.length)]
        const chosen = []
        for (const group of STORY_KEYWORD_GROUPS) {
          chosen.push(pick(group.words))
          if (group.id === 'act') chosen.push(pick(group.words))
        }
        setStory(previous => ({ ...previous, keywords: [...new Set(chosen)] }))
      }, [])

      /** Save the current keyword set as a named preset. */
      const savePreset = useCallback(() => {
        let name = ''
        try {
          name = window.prompt(t('presetName'), story.theme === '' ? t('presetDefault') : story.theme) ?? ''
        } catch {
          name = ''
        }
        if (name.trim() === '') return
        const next = presets.filter(preset => preset.name !== name.trim())
        next.push({ name: name.trim(), keywords: [...story.keywords], theme: story.theme })
        setPresets(next)
        writePresets(next)
      }, [presets, story.keywords, story.theme, t])

      /** Apply one saved preset. */
      const applyPreset = useCallback((name) => {
        const preset = presets.find(item => item.name === name)
        if (preset === undefined) return
        setStory(previous => ({
          ...previous,
          keywords: Array.isArray(preset.keywords) ? [...preset.keywords] : [],
          theme: typeof preset.theme === 'string' ? preset.theme : previous.theme,
        }))
      }, [presets])

      /** Ask the model for a shot list from the selected theme and keywords. */
      const generateScript = useCallback(async () => {
        if (storyBusy || storyRunning) return
        if (story.theme.trim() === '' && story.keywords.length === 0) return
        setStoryBusy(true)
        setStoryError('')
        try {
          if (story.id !== '') {
            await fetch(`${ROUTE}/script-save`, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({ script: story }),
            }).catch(() => null)
          }
          const response = await fetch(`${ROUTE}/script`, {
            method: 'POST',
            cache: 'no-store',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify({
              theme: story.theme,
              keywords: story.keywords,
              shots: story.shots,
              lora: currentStoryLora,
              trigger: storyTrigger,
            }),
          })
          const payload = await response.json().catch(() => ({}))
          if (!response.ok || typeof payload?.error === 'string') {
            throw new Error(typeof payload?.error === 'string' ? payload.error : `${String(response.status)} ${response.statusText}`.trim())
          }
          const scenes = Array.isArray(payload.scenes) ? payload.scenes.map((scene, index) => ({
            index,
            source: typeof scene.zh === 'string' ? scene.zh : '',
            prompt: composePrompt(scene.prompt),
            tags: scene.prompt,
            status: 'idle',
            filename: '',
            subfolder: '',
            type: 'output',
            seed: null,
          })) : []
          const text = (Array.isArray(payload.scenes) ? payload.scenes : [])
            .map(scene => `${typeof scene.zh === 'string' ? scene.zh : ''} | ${scene.prompt}`)
            .join('\n')
          setStory(previous => ({
            ...previous,
            id: `s${Date.now().toString(36)}${String(Math.floor(Math.random() * 1000))}`,
            title: typeof payload.title === 'string' && payload.title !== '' ? payload.title : previous.title,
            text,
            scenes,
          }))
        } catch (error) {
          setStoryError(error instanceof Error ? error.message : String(error))
        } finally {
          setStoryBusy(false)
        }
      }, [story.theme, story.keywords, story.shots, storyBusy, storyRunning, composePrompt, currentStoryLora, storyTrigger, story])

      const regenerateScene = useCallback(async (index) => {
        if (storyRunning) return
        const scene = story.scenes[index]
        if (scene === undefined) return
        const scriptId = story.id === '' ? `s${Date.now().toString(36)}` : story.id
        if (story.id === '') setStory(previous => ({ ...previous, id: scriptId }))
        setStoryRunning(true)
        const next = await sampleScene(scene, index, scriptId)
        setStory(previous => ({
          ...previous,
          scenes: previous.scenes.map((item, at) => (at === index ? next : item)),
        }))
        setStoryRunning(false)
      }, [story.scenes, story.id, storyRunning, sampleScene])

      const resetFilters = useCallback(() => {
        setPreferences(previous => ({ ...previous, query: '', rating: 'all' }))
      }, [])

      const setTab = useCallback((next) => {
        setPreferences(previous => ({ ...previous, tab: next }))
      }, [])

      const openRecord = useCallback((id) => {
        setPreferences(previous => ({ ...previous, selectedId: id, tab: 'board' }))
      }, [])

      useEffect(() => {
        const onKeyDown = (event) => {
          if (event.key === 'Escape' && outputZoom) {
            event.preventDefault()
            setOutputZoom(false)
            return
          }
          if (event.key === 'Escape' && zoomed) {
            event.preventDefault()
            setZoomed(false)
          }
        }
        window.addEventListener('keydown', onKeyDown, true)
        return () => { window.removeEventListener('keydown', onKeyDown, true) }
      }, [zoomed, outputZoom])

      /** Tag counts over the whole table, for the ideas tab. */
      const tagCounts = useMemo(() => {
        const counts = new Map()
        for (const item of records.items) {
          for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1)
        }
        return [...counts.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
      }, [records.items])

      const favoriteCount = records.items.reduce(
        (count, item) => (favorites.has(item.id) ? count + 1 : count), 0,
      )
      const index = selected === null ? -1 : shown.findIndex(item => item.id === selected.id)
      const readAt = records.readAt === null
        ? ''
        : new Date(records.readAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

      const notice = records.status === 'loading'
        ? null
        : records.status === 'error'
          ? h('div', { className: 'aw-notice' },
            h('span', { className: 'aw-noticeError' }, t('loadFailed', { message: records.error })),
            h('button', { type: 'button', className: 'aw-button', onClick: refresh }, t('retry')))
          : shown.length === 0
            ? h('div', { className: 'aw-empty' },
              h('span', null, t('empty')),
              h('button', { type: 'button', className: 'aw-button', onClick: resetFilters }, t('resetFilters')))
            : null

      const tabButton = (id, label, glyph) => h('button', {
        key: id,
        type: 'button',
        role: 'tab',
        className: 'aw-tab',
        'aria-selected': tab === id ? 'true' : 'false',
        onClick: () => { setTab(id) },
      }, glyph === undefined ? null : h(glyph, { size: 15 }), h('span', null, label))

      const top = h('div', { className: 'aw-top' },
        h('div', { className: 'aw-tabs', role: 'tablist', 'aria-label': t('tabLabel') },
          tabButton('gallery', t('tabGallery'), GridGlyph),
          tabButton('board', t('tabBoard'), BoardGlyph),
          tabButton('outputs', t('tabOutputs'), ImageGlyph),
          tabButton('dataset', t('tabDataset'), LayersGlyph),
          tabButton('story', t('tabStory'), BookGlyph),
          tabButton('ideas', t('tabIdeas'), SparkGlyph),
          tabButton('favorites', t('tabFavorites'), StarGlyph),
          tabButton('trash', t('tabTrash'), TrashGlyph)),
        h('span', { className: 'aw-spacer' }),
        h('span', { className: 'aw-count' },
          t('summary', { shown: shown.length, total: records.items.length }),
          readAt === '' ? null : ` · ${readAt}`),
        h('button', {
          type: 'button',
          className: 'aw-button',
          onClick: refresh,
          disabled: records.status === 'loading',
          title: t('refresh'),
        }, h(RefreshGlyph, { size: 14 }), h('span', null, t('refresh'))),
        h('button', {
          type: 'button',
          className: 'aw-button',
          onClick: onClose,
          title: t('close'),
        }, h(CloseGlyph, { size: 14 }), h('span', null, t('close'))))

      const toolbar = h('div', { className: 'aw-toolbar' },
        tab === 'outputs'
          ? h('select', {
            className: 'aw-select aw-sourceSelect',
            value: outputLora,
            'aria-label': t('loraLabel'),
            title: t('loraLabel'),
            onChange: (event) => { setOutputLora(event.target.value) },
          },
          h('option', { value: '' }, t('allLoras')),
          outputLoraChoices.map(name => h('option', { key: name, value: name }, name)))
          : sources.length > 0 && h('select', {
            className: 'aw-select aw-sourceSelect',
            value: preferences.source,
            'aria-label': t('sourceLabel'),
            title: t('sourceLabel'),
            onChange: (event) => {
              const value = event.target.value
              setPreferences(previous => ({ ...previous, source: value, selectedId: null }))
            },
          }, sources.map(source => h('option', { key: source.id, value: source.id },
            `${source.label} · ${String(source.count)}`))),
        tab !== 'outputs' && h('button', {
          type: 'button',
          className: 'aw-button',
          title: t('reveal'),
          onClick: () => { revealSource(preferences.source) },
        }, h(FolderGlyph, { size: 14 }), h('span', null, t('reveal'))),
        h('div', { className: 'aw-search' },
          h(SearchGlyph, { size: 14 }),
          h('input', {
            type: 'search',
            value: query,
            placeholder: t('searchPlaceholder'),
            'aria-label': t('searchLabel'),
            onChange: (event) => {
              const value = event.target.value
              setPreferences(previous => ({ ...previous, query: value }))
            },
          }),
          query !== '' && h('button', {
            type: 'button',
            className: 'aw-clear',
            'aria-label': t('clearSearch'),
            title: t('clearSearch'),
            onClick: () => { setPreferences(previous => ({ ...previous, query: '' })) },
          }, h(CloseGlyph, { size: 12 }))),
        records.sourceKind === 'table' && h('div', { className: 'aw-chips', role: 'group', 'aria-label': t('ratingLabel') },
          h('button', {
            type: 'button',
            className: 'aw-chip',
            'aria-pressed': rating === 'all' ? 'true' : 'false',
            onClick: () => { setPreferences(previous => ({ ...previous, rating: 'all' })) },
          }, t('ratingAll')),
          RATING_VALUES.map(value => h('button', {
            key: value,
            type: 'button',
            className: 'aw-chip',
            'aria-pressed': rating === value ? 'true' : 'false',
            onClick: () => { setPreferences(previous => ({ ...previous, rating: value })) },
          }, t(`rating.${value}`)))),
        h('span', { className: 'aw-spacer' }),
        h('span', { className: 'aw-count' }, `${t('favoritesOnly')} ${String(favoriteCount)}`))

      const list = notice !== null
        ? h('div', { className: 'aw-listScroll' }, notice)
        : h('div', { className: 'aw-rows', role: 'list' }, [
          ...shownPage.map(item => h(RecordRow, {
            key: item.id,
            item,
            selected: selected !== null && item.id === selected.id,
            favorite: favorites.has(item.id),
            onOpen: openRecord,
            t,
          })),
          moreCount > 0 ? h('button', {
            key: 'more',
            type: 'button',
            className: 'aw-more',
            onClick: () => { setListLimit(value => value + 200) },
          }, t('loadMore', { count: moreCount })) : null,
        ].filter(Boolean))

      const side = h('div', { className: 'aw-side' },
        h('div', { className: 'aw-sideHead' },
          h('h2', { className: 'aw-sideTitle' }, t('records')),
          h('span', { className: 'aw-badge' }, String(shown.length)),
          h('span', { className: 'aw-spacer' })),
        library.length === 0 ? null : h('div', { className: 'aw-storyLib' },
          h('select', {
            className: 'aw-select',
            value: preferences.source.startsWith('script:') ? preferences.source.slice('script:'.length) : '',
            'aria-label': t('storyLibrary'),
            onChange: (event) => {
              const id = event.target.value
              if (id === '') return
              setPreferences(previous => ({ ...previous, source: `script:${id}`, selectedId: null }))
            },
          },
          h('option', { value: '' }, t('storyLibrary')),
          library.map(item => h('option', { key: item.id, value: item.id },
            `${typeof item.title === 'string' && item.title !== '' ? item.title : '未命名'} · ${String(Array.isArray(item.scenes) ? item.scenes.length : 0)}`)))),
        list)

      const sessionResults = selected === null
        ? []
        : sessionItems.filter(result => result.recordId === selected.id)
      const recordedResults = history.items.flatMap(record => (Array.isArray(record.images) ? record.images : []).map(image => ({
        key: `g${String(record.id)}:${image.filename}`,
        generationId: record.id,
        filename: image.filename,
        dir: typeof image.dir === 'string' ? image.dir : '',
        subfolder: image.subfolder,
        type: 'output',
        at: Date.parse(record.createdAt) || 0,
        recordId: record.recordKey,
        seed: record.seed,
        width: Number.isFinite(record.width) ? record.width : (Number.isFinite(image.width) ? image.width : null),
        height: Number.isFinite(record.height) ? record.height : (Number.isFinite(image.height) ? image.height : null),
      })))
      const seenResults = new Set()
      const panelResults = recordedResults
        .concat([...sessionResults].reverse())
        .filter((result) => {
          if (seenResults.has(result.filename)) return false
          seenResults.add(result.filename)
          return true
        })
        .sort((left, right) => right.at - left.at)
        .slice(0, 30)

      const viewingResult = panelResults.find(result => result.filename === viewingFile) ?? null
      const resultUrl = viewingResult === null ? null : outputImageUrl(viewingResult)
      const stageUrl = selected === null
        ? null
        : showResult && resultUrl !== null
          ? resultUrl
          : imageUrl(selected)
      const stageEmpty = selected !== null && (stageUrl === null || stageUrl === '')
      const stageIsResult = showResult && resultUrl !== null && viewingResult !== null
      const stageFile = selected === null
        ? ''
        : stageIsResult ? viewingResult.filename : (selected.file !== '' ? selected.file : selected.id)
      const stageWidth = stageIsResult ? viewingResult.width : selected === null ? null : selected.width
      const stageHeight = stageIsResult ? viewingResult.height : selected === null ? null : selected.height

      const viewerResult = viewerIndex === null ? null : panelResults[viewerIndex] ?? null
      const viewerUrl = viewerResult === null ? null : outputImageUrl(viewerResult)

      const openViewer = () => {
        if (panelResults.length === 0) {
          setZoomed(true)
          return
        }
        const at = viewingResult === null
          ? 0
          : Math.max(0, panelResults.findIndex(result => result.filename === viewingResult.filename))
        setViewerIndex(at)
      }

      const moveViewer = (delta) => {
        if (viewerIndex === null || panelResults.length === 0) return
        const next = (viewerIndex + delta + panelResults.length) % panelResults.length
        setViewerIndex(next)
        setViewingFile(panelResults[next].filename)
      }

      /** Step through the generation history of the current record. */
      const cycleResult = (delta) => {
        if (viewingResult === null || panelResults.length === 0) return
        const at = panelResults.findIndex(result => result.filename === viewingResult.filename)
        const next = panelResults[(at + delta + panelResults.length) % panelResults.length]
        if (next === undefined) return
        setViewingFile(next.filename)
        setShowResult(true)
      }

      useEffect(() => {
        if (viewerIndex === null) return
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            setViewerIndex(null)
            return
          }
          if (event.key === 'ArrowLeft') {
            event.preventDefault()
            moveViewer(-1)
          } else if (event.key === 'ArrowRight') {
            event.preventDefault()
            moveViewer(1)
          } else if (event.key === 'f' || event.key === 'F') {
            event.preventDefault()
            toggleFullscreen(viewerRef.current)
          }
        }
        window.addEventListener('keydown', onKeyDown, true)
        return () => { window.removeEventListener('keydown', onKeyDown, true) }
      }, [viewerIndex, panelResults])

      useEffect(() => {
        if (tab !== 'board' || viewerIndex !== null) return
        const onKeyDown = (event) => {
          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
          const target = event.target
          const typing = target instanceof HTMLElement
            && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
          if (typing) return
          event.preventDefault()
          const delta = event.key === 'ArrowLeft' ? -1 : 1
          if (showResult && viewingResult !== null && panelResults.length > 0) {
            const at = panelResults.findIndex(result => result.filename === viewingResult.filename)
            const next = panelResults[(at + delta + panelResults.length) % panelResults.length]
            if (next !== undefined) setViewingFile(next.filename)
            return
          }
          step(delta)
        }
        window.addEventListener('keydown', onKeyDown, true)
        return () => { window.removeEventListener('keydown', onKeyDown, true) }
      }, [tab, viewerIndex, showResult, viewingResult, panelResults, step])

      const canvas = h('div', { className: 'aw-canvas' },
        selected === null || stageEmpty
          ? h('div', { className: 'aw-hint' }, h(SparkGlyph, { size: 28 }),
            h('span', null, selected === null ? t('emptyBoard') : t('sceneEmpty')))
          : h('button', {
            type: 'button',
            className: 'aw-stage',
            title: t('openImage'),
            onClick: openViewer,
          }, h('img', { src: stageUrl, alt: selected.file !== '' ? selected.file : selected.id })),
        selected !== null && resultUrl !== null && h('div', { className: 'aw-canvasTabs' },
          h('button', {
            type: 'button',
            className: 'aw-canvasTab',
            'aria-pressed': showResult ? 'false' : 'true',
            onClick: () => { setShowResult(false) },
          }, t('reference')),
          h('button', {
            type: 'button',
            className: 'aw-canvasTab',
            'aria-pressed': showResult ? 'true' : 'false',
            onClick: () => { setShowResult(true) },
          }, t('generated'))),
        selected !== null && h('div', { className: 'aw-canvasBar' },
          h('button', {
            type: 'button', className: 'aw-iconBtn', title: t('prev'), 'aria-label': t('prev'),
            onClick: () => { step(-1) },
          }, h(ChevronGlyph, { size: 16, direction: 'left' })),
          h('span', { className: 'aw-count' }, `${String(index + 1)}/${String(shown.length)}`),
          h('button', {
            type: 'button', className: 'aw-iconBtn', title: t('next'), 'aria-label': t('next'),
            onClick: () => { step(1) },
          }, h(ChevronGlyph, { size: 16, direction: 'right' })),
          h('button', {
            type: 'button', className: 'aw-iconBtn', title: t('fullscreen'), 'aria-label': t('fullscreen'),
            onClick: fullscreenStage,
          }, h(ExpandGlyph, { size: 15 })),
          showResult && panelResults.length > 1 && h('button', {
            type: 'button', className: 'aw-iconBtn', title: t('prevResult'), 'aria-label': t('prevResult'),
            onClick: () => { cycleResult(-1) },
          }, h(ChevronGlyph, { size: 16, direction: 'left' })),
          showResult && panelResults.length > 1 && h('button', {
            type: 'button', className: 'aw-iconBtn', title: t('nextResult'), 'aria-label': t('nextResult'),
            onClick: () => { cycleResult(1) },
          }, h(ChevronGlyph, { size: 16, direction: 'right' })),
          h('button', {
            type: 'button', className: 'aw-iconBtn', title: t('openImage'), 'aria-label': t('openImage'),
            onClick: openViewer,
          }, h(ZoomGlyph, { size: 16 }))),
        selected !== null && h('div', { className: 'aw-canvasFoot' },
          h('span', null, stageFile),
          h('span', { className: 'aw-spacer' }),
          Number.isFinite(stageWidth) && Number.isFinite(stageHeight)
            ? h('span', null, `${String(stageWidth)} × ${String(stageHeight)}`)
            : null))

      const panel = selected === null
        ? h('aside', { className: 'aw-panel' },
          h('div', { className: 'aw-panelHead' }, h('h2', { className: 'aw-panelTitle' }, t('prompt'))),
          h('div', { className: 'aw-hint' }, h('span', null, t('emptyBoard'))))
        : h(PromptPanel, {
          item: selected,
          favorite: favorites.has(selected.id),
          copied,
          run,
          active,
          comfy,
          lora: preferences.lora,
          strength: preferences.strength,
          trigger: activeTrigger,
          count: preferences.count,
          seed: preferences.seed,
          seedLock: preferences.seedLock,
          reference: preferences.reference,
          referenceWeight: preferences.referenceWeight,
          onReference: (value) => { setPreferences(previous => ({ ...previous, reference: value })) },
          onReferenceWeight: (value) => { setPreferences(previous => ({ ...previous, referenceWeight: value })) },
          onCount: (value) => { setPreferences(previous => ({ ...previous, count: value })) },
          onSeed: (value) => { setPreferences(previous => ({ ...previous, seed: value })) },
          onSeedLock: (value) => { setPreferences(previous => ({ ...previous, seedLock: value })) },
          draft: preferences.edited[selected.id] ?? {},
          results: panelResults,
          activeFile: viewingFile,
          onPickFile: (file) => { setViewingFile(file) },
          onDeleteResult: deleteResult,
          onCopy: handleCopy,
          onToggleFavorite: toggleFavorite,
          onSearchTag: searchTag,
          onGenerate: generate,
          onLora: (value) => {
            setPreferences(previous => ({
              ...previous,
              lora: value,
              trigger: previous.loraTriggers[value] ?? triggerForLora(value, comfy.lora, comfy.trigger),
            }))
          },
          onStrength: (value) => { setPreferences(previous => ({ ...previous, strength: value })) },
          onTrigger: (value) => {
            setPreferences(previous => ({
              ...previous,
              trigger: value,
              loraTriggers: value === ''
                ? previous.loraTriggers
                : { ...previous.loraTriggers, [currentLora]: value },
            }))
          },
          onEditPrompt: (value) => {
            const id = selected.id
            setPreferences(previous => ({
              ...previous,
              edited: { ...previous.edited, [id]: { ...previous.edited[id], prompt: value } },
            }))
          },
          onEditNegative: (value) => {
            const id = selected.id
            setPreferences(previous => ({
              ...previous,
              edited: { ...previous.edited, [id]: { ...previous.edited[id], negative: value } },
            }))
          },
          onResetEdit: () => {
            const id = selected.id
            setPreferences((previous) => {
              const edited = { ...previous.edited }
              delete edited[id]
              return { ...previous, edited }
            })
          },
          t,
        })

      const grid = h('div', { className: 'aw-gridWrap' },
        notice !== null
          ? notice
          : h(React.Fragment, null,
            h('div', { className: 'aw-grid' }, shownPage.map(item => h(Tile, {
              key: item.id,
              item,
              selected: selected !== null && item.id === selected.id,
              favorite: favorites.has(item.id),
              onOpen: openRecord,
              onToggleFavorite: toggleFavorite,
              t,
            }))),
            moreCount > 0 ? h('button', {
              type: 'button',
              className: 'aw-more',
              onClick: () => { setListLimit(value => value + 200) },
            }, t('loadMore', { count: moreCount })) : null))

      const ideas = h('div', { className: 'aw-ideas' },
        h('h2', null, t('ideasTitle')),
        h('p', null, t('ideasHint')),
        tagCounts.length === 0
          ? h('span', { className: 'aw-textEmpty' }, t('noTagsAtAll'))
          : h('div', { className: 'aw-cloud' }, tagCounts.map(([tag, count]) => h('button', {
            key: tag,
            type: 'button',
            className: 'aw-cloudTag',
            title: t('searchTag', { tag }),
            onClick: () => { searchTag(tag) },
          }, h('span', null, tag), h('b', null, String(count))))))

      const outputUrl = item => outputImageUrl({
        dir: item.dir,
        subfolder: item.subfolder,
        filename: item.filename,
        type: 'output',
        at: item.mtime,
      })
      const outputKeyOf = item => `${item.dir}/${item.subfolder}/${item.filename}`
      const outputFavorites = useMemo(
        () => new Set(favoriteImages.map(item => `${item.dir}/${item.subfolder}/${item.filename}`)),
        [favoriteImages],
      )
      const outputTerms = useMemo(
        () => outputQuery.trim().toLowerCase().split(/\s+/u).filter(term => term !== ''),
        [outputQuery],
      )
      const visibleOutputs = useMemo(() => outputs.items.filter((item) => {
        if (outputOnlyCurrent && selected !== null && item.recordId !== selected.id) return false
        if (outputLora !== '' && item.lora !== outputLora) return false
        if (outputFavoritesOnly && !outputFavorites.has(outputKeyOf(item))) return false
        if (outputTerms.length > 0) {
          const haystack = `${item.filename}\n${typeof item.prompt === 'string' ? item.prompt : ''}\n${item.recordId ?? ''}`.toLowerCase()
          if (!outputTerms.every(term => haystack.includes(term))) return false
        }
        return true
      }).sort((left, right) => (outputSort === 'old'
        ? left.mtime.localeCompare(right.mtime)
        : right.mtime.localeCompare(left.mtime))), [
        outputs.items, outputOnlyCurrent, selected, outputLora, outputFavoritesOnly,
        outputFavorites, outputTerms, outputSort,
      ])

      const toggleOutputFavorite = useCallback((item) => {
        void toggleFavoriteEntry({
          dir: item.dir,
          subfolder: item.subfolder,
          filename: item.filename,
          prompt: typeof item.prompt === 'string' ? item.prompt : '',
          negative: '',
          lora: typeof item.lora === 'string' ? item.lora : '',
          strength: typeof item.strength === 'number' ? item.strength : null,
          seed: typeof item.seed === 'number' ? item.seed : null,
          recordKey: typeof item.recordId === 'string' ? item.recordId : null,
          source: 'outputs',
        })
      }, [toggleFavoriteEntry])

      const deleteOutput = useCallback((target) => {
        if (target.generationId === undefined) return
        fetch(`${ROUTE}/history-delete`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: target.generationId }),
        }).then(async (response) => {
          if (!response.ok) throw new Error(String(response.status))
          setOutputs(previous => ({
            ...previous,
            items: previous.items.filter(entry => !(
              entry.dir === target.dir
              && entry.subfolder === target.subfolder
              && entry.filename === target.filename)),
          }))
          setHistory(previous => ({
            ...previous,
            items: previous.items.filter(record => record.id !== target.generationId),
          }))
        }).catch(() => {})
      }, [])

      const deleteBulkOutputs = useCallback(() => {
        const targets = outputs.items.filter(item =>
          bulkKeys.includes(outputKeyOf(item)) && item.generationId !== undefined)
        if (targets.length === 0) return
        Promise.all(targets.map(item => fetch(`${ROUTE}/history-delete`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ id: item.generationId }),
        }).catch(() => null))).then(() => {
          setBulkKeys([])
          setBulkMode(false)
          const removed = new Set(targets.map(target => outputKeyOf(target)))
          setOutputs(previous => ({
            ...previous,
            items: previous.items.filter(item => !removed.has(outputKeyOf(item))),
          }))
          const removedIds = new Set(targets.map(target => target.generationId))
          setHistory(previous => ({
            ...previous,
            items: previous.items.filter(record => !removedIds.has(record.id)),
          }))
        })
      }, [outputs.items, bulkKeys])

      /** Drag the divider to resize the right-hand detail panel. */
      const startPanelResize = useCallback((event) => {
        event.preventDefault()
        const startX = event.clientX
        const startWidth = panelWidthRef.current
        const onMove = (moveEvent) => {
          const next = Math.min(820, Math.max(240, startWidth - (moveEvent.clientX - startX)))
          panelWidthRef.current = next
          setPanelWidth(next)
        }
        const onUp = () => {
          window.removeEventListener('mousemove', onMove)
          window.removeEventListener('mouseup', onUp)
          setPreferences(previous => ({ ...previous, detailWidth: panelWidthRef.current }))
        }
        window.addEventListener('mousemove', onMove)
        window.addEventListener('mouseup', onUp)
      }, [])

      const outputGrid = outputs.status === 'loading'
        ? h(LoadingBar, { label: t('loadingRecords', { label: t('tabOutputs') }) })
        : outputs.status === 'error'
          ? h('div', { className: 'aw-notice' },
            h('span', { className: 'aw-noticeError' }, outputs.error),
            h('button', { type: 'button', className: 'aw-button', onClick: loadOutputs }, t('retry')))
          : visibleOutputs.length === 0
            ? h('div', { className: 'aw-empty' }, t('outputEmpty'))
            : h('div', { className: 'aw-grid' }, visibleOutputs.map((item) => {
              const key = `${item.dir}/${item.subfolder}/${item.filename}`
              return h('div', { key, className: 'aw-tile' },
                h('button', {
                  type: 'button',
                  className: 'aw-thumb',
                  'aria-current': picked !== null && picked.key === key ? 'true' : 'false',
                  title: item.filename,
                  onClick: () => {
                    if (bulkMode) {
                      setBulkKeys(previous => (previous.includes(key)
                        ? previous.filter(entry => entry !== key)
                        : [...previous, key]))
                      return
                    }
                    pickOutput(item)
                  },
                }, h(PreviewImage, { src: outputUrl(item), alt: item.filename, t })),
                bulkMode && h('span', {
                  className: 'aw-bulkMark',
                  'data-on': bulkKeys.includes(key) ? 'true' : 'false',
                }, bulkKeys.includes(key) ? '✓' : ''),
                h('button', {
                  type: 'button',
                  className: 'aw-star',
                  'data-on': outputFavorites.has(key) ? 'true' : 'false',
                  'aria-pressed': outputFavorites.has(key) ? 'true' : 'false',
                  'aria-label': outputFavorites.has(key) ? t('favoriteRemove') : t('favoriteAdd'),
                  title: outputFavorites.has(key) ? t('favoriteRemove') : t('favoriteAdd'),
                  onClick: (event) => { event.stopPropagation(); toggleOutputFavorite(item) },
                }, h(StarGlyph, { size: 14, filled: outputFavorites.has(key) })),
                item.generationId !== undefined && h('button', {
                  type: 'button',
                  className: 'aw-resultDelete aw-outputDelete',
                  title: t('deleteRecord'),
                  'aria-label': t('deleteRecord'),
                  onClick: (event) => { event.stopPropagation(); deleteOutput(item) },
                }, h(CloseGlyph, { size: 10 })),
                h('div', { className: 'aw-tileId' },
                  h('span', null, item.recordId === '' ? item.filename : item.recordId)))
            }))

      const outputMeta = picked === null ? null : picked.meta
      const outputPanel = h('aside', {
        className: 'aw-panel',
        style: { width: `${panelWidth}px` },
        'aria-label': t('tabOutputs'),
      },
        h('div', { className: 'aw-panelHead' },
          h('h2', { className: 'aw-panelTitle' }, t('tabOutputs')),
          h('span', { className: 'aw-spacer' }),
          h('span', { className: 'aw-panelKicker' }, picked === null ? '' : picked.item.filename),
          h('button', {
            type: 'button',
            className: 'aw-iconBtn',
            title: t('fullscreen'),
            'aria-label': t('fullscreen'),
            onClick: fullscreenPanel,
          }, h(ExpandGlyph, { size: 15 }))),
        picked === null
          ? h('div', { className: 'aw-hint' }, h('span', null, t('outputPick')))
          : picked.status === 'loading'
            ? h('div', { className: 'aw-notice' }, t('loading'))
            : h(React.Fragment, null,
              h('button', {
                type: 'button',
                className: 'aw-stage',
                title: t('openOutput'),
                onClick: () => { setOutputZoom(true) },
              }, h('img', { src: outputUrl(picked.item), alt: picked.item.filename })),
              h('div', { className: 'aw-meta' },
                h('span', null, picked.item.recordId === '' ? picked.item.filename : picked.item.recordId),
                h('span', null, picked.item.mtime.slice(0, 16).replace('T', ' '))),
              h('div', { className: 'aw-panelActions', style: { marginTop: '4px' } },
                h('a', {
                  className: 'aw-button',
                  href: outputUrl(picked.item),
                  download: picked.item.filename,
                  title: t('download'),
                }, t('download'))),
              outputMeta === null
                ? h('p', { className: 'aw-textEmpty' }, t('noMeta'))
                : h(React.Fragment, null,
                  h('div', { className: 'aw-meta' },
                    outputMeta.lora !== '' ? h('span', null, `${t('loraLabel')}: ${outputMeta.lora}`) : null,
                    outputMeta.strength !== null ? h('span', null, `${t('strengthLabel')}: ${outputMeta.strength}`) : null,
                    outputMeta.seed !== null ? h('span', null, `${t('seedLabel')}: ${outputMeta.seed}`) : null,
                    outputMeta.steps !== null ? h('span', null, `steps: ${String(outputMeta.steps)}`) : null,
                    outputMeta.sampler !== '' ? h('span', null, outputMeta.sampler) : null,
                    outputMeta.width !== null && outputMeta.height !== null
                      ? h('span', null, `${String(outputMeta.width)} × ${String(outputMeta.height)}`)
                      : null),
                  h('div', { className: 'aw-field' },
                    h('div', { className: 'aw-fieldHead' },
                      h('span', { className: 'aw-label' }, t('prompt')),
                      h('span', { className: 'aw-spacer' }),
                      h('button', {
                        type: 'button',
                        className: 'aw-button',
                        disabled: outputMeta.prompt === '',
                        'data-done': copied === 'output' ? 'true' : 'false',
                        onClick: () => { handleCopy('output', outputMeta.prompt) },
                      }, copied === 'output' ? t('copied') : t('copyPrompt'))),
                    h('textarea', {
                      className: 'aw-text',
                      readOnly: true,
                      spellCheck: false,
                      value: outputMeta.prompt,
                      'aria-label': t('prompt'),
                    })),
                  h('div', { className: 'aw-field' },
                    h('div', { className: 'aw-fieldHead' },
                      h('span', { className: 'aw-label' }, t('negative'))),
                    h('textarea', {
                      className: 'aw-text aw-textShort',
                      readOnly: true,
                      spellCheck: false,
                      value: outputMeta.negative,
                      'aria-label': t('negative'),
                    })))))

      const outputsView = h('div', { className: 'aw-main' },
        h('div', { className: 'aw-gridWrap' },
          h('div', { className: 'aw-sideHead' },
            h('h2', { className: 'aw-sideTitle' }, t('tabOutputs')),
            h('span', { className: 'aw-badge' }, t('outputCount', { count: visibleOutputs.length })),
            h('span', { className: 'aw-spacer' }),
            h('button', {
              type: 'button',
              className: 'aw-chip',
              'aria-pressed': outputOnlyCurrent ? 'true' : 'false',
              onClick: () => { setOutputOnlyCurrent(value => !value) },
            }, t('outputOnlyCurrent')),
            h('button', {
              type: 'button',
              className: 'aw-chip',
              'aria-pressed': bulkMode ? 'true' : 'false',
              onClick: () => {
                setBulkMode(value => !value)
                setBulkKeys([])
              },
            }, t('bulkManage')),
            bulkMode && h('button', {
              type: 'button',
              className: 'aw-chip',
              onClick: () => {
                setBulkKeys(visibleOutputs
                  .filter(item => item.generationId !== undefined)
                  .map(item => outputKeyOf(item)))
              },
            }, t('selectAll')),
            bulkMode && h('button', {
              type: 'button',
              className: 'aw-chip',
              disabled: bulkKeys.length === 0,
              onClick: () => { deleteBulkOutputs() },
            }, t('deleteSelected', { count: bulkKeys.length }))),
          h('div', { className: 'aw-toolbar' },
            h('div', { className: 'aw-search' },
              h(SearchGlyph, { size: 14 }),
              h('input', {
                type: 'search',
                value: outputQuery,
                placeholder: t('outputSearchPlaceholder'),
                'aria-label': t('outputSearchPlaceholder'),
                onChange: (event) => { setOutputQuery(event.target.value) },
              }),
              outputQuery !== '' && h('button', {
                type: 'button',
                className: 'aw-clear',
                'aria-label': t('clearSearch'),
                title: t('clearSearch'),
                onClick: () => { setOutputQuery('') },
              }, h(CloseGlyph, { size: 12 }))),
            h('select', {
              className: 'aw-select aw-sourceSelect',
              value: outputSort,
              'aria-label': t('sortLabel'),
              onChange: (event) => { setOutputSort(event.target.value) },
            },
            h('option', { value: 'new' }, t('sortNew')),
            h('option', { value: 'old' }, t('sortOld'))),
            h('button', {
              type: 'button',
              className: 'aw-chip',
              'aria-pressed': outputFavoritesOnly ? 'true' : 'false',
              onClick: () => { setOutputFavoritesOnly(value => !value) },
            }, h(StarGlyph, { size: 13, filled: outputFavoritesOnly }),
            h('span', null, `${t('favoritesOnly')} ${String(outputFavorites.size)}`))),
          outputGrid),
        h('div', {
          className: 'aw-resizer',
          role: 'separator',
          'aria-orientation': 'vertical',
          title: t('dragResize'),
          onMouseDown: startPanelResize,
        }),
        outputPanel)

      const datasetRows = dataset.folders.map(folder => h('div', { key: folder.name, className: 'aw-dsGroup' },
        h('div', { className: 'aw-dsGroupTitle' }, folder.name),
        folder.versions.map(item => h('button', {
          key: item.id,
          type: 'button',
          className: 'aw-row',
          'aria-current': version.id === item.id ? 'true' : 'false',
          onClick: () => { openVersion(item.id) },
        },
        h('span', { className: 'aw-rowBody' },
          h('span', { className: 'aw-rowId' }, item.name),
          h('span', { className: 'aw-rowMeta' },
            h('span', null, t('imageCount', { count: item.count }))))))))

      const datasetGrid = version.status === 'loading'
        ? h(LoadingBar, { label: t('loadingRecords', { label: version.id }) })
        : version.status === 'error'
          ? h('div', { className: 'aw-notice' },
            h('span', { className: 'aw-noticeError' }, version.error))
          : version.status === 'idle'
            ? h('div', { className: 'aw-empty' }, t('datasetPick'))
            : version.items.length === 0
              ? h('div', { className: 'aw-empty' }, t('datasetEmpty'))
              : h('div', { className: 'aw-grid' }, version.items.map(item => h('div', {
                key: item.path,
                className: 'aw-tile',
              },
              h('button', {
                type: 'button',
                className: 'aw-thumb',
                'aria-current': pickedImage !== null && pickedImage.path === item.path ? 'true' : 'false',
                title: item.name,
                onClick: () => { setPickedImage(item) },
              }, h('img', {
                src: typeof item.imageUrl === 'string' && item.imageUrl !== ''
                  ? item.imageUrl
                  : `${ROUTE}/dataset-image?path=${encodeURIComponent(item.path)}`,
                alt: item.name,
                loading: 'lazy',
                decoding: 'async',
              })),
              h('div', { className: 'aw-tileId' }, h('span', null, item.name)))))

      const datasetPanel = h('aside', { className: 'aw-panel', 'aria-label': t('captionLabel') },
        h('div', { className: 'aw-panelHead' },
          h('h2', { className: 'aw-panelTitle' }, t('datasetTitle')),
          h('span', { className: 'aw-spacer' }),
          h('span', { className: 'aw-panelKicker' }, pickedImage === null ? '' : pickedImage.name),
          h('button', {
            type: 'button',
            className: 'aw-iconBtn',
            title: t('fullscreen'),
            'aria-label': t('fullscreen'),
            onClick: fullscreenPanel,
          }, h(ExpandGlyph, { size: 15 }))),
        pickedImage === null
          ? h('div', { className: 'aw-hint' }, h('span', null, t('datasetPick')))
          : h(React.Fragment, null,
            h('img', {
              className: 'aw-datasetImage',
              src: typeof pickedImage.imageUrl === 'string' && pickedImage.imageUrl !== ''
                ? pickedImage.imageUrl
                : `${ROUTE}/dataset-image?path=${encodeURIComponent(pickedImage.path)}`,
              alt: pickedImage.name,
            }),
            h('div', { className: 'aw-meta' },
              h('span', null, version.id),
              h('span', null, pickedImage.path)),
            h('div', { className: 'aw-field' },
              h('div', { className: 'aw-fieldHead' },
                h('span', { className: 'aw-label' }, t('captionLabel')),
                h('span', { className: 'aw-spacer' }),
                h('button', {
                  type: 'button',
                  className: 'aw-button',
                  disabled: pickedImage.caption === '',
                  'data-done': copied === 'caption' ? 'true' : 'false',
                  onClick: () => { handleCopy('caption', pickedImage.caption) },
                }, copied === 'caption' ? t('copied') : t('copyCaption'))),
              h('textarea', {
                className: 'aw-text',
                readOnly: true,
                spellCheck: false,
                value: pickedImage.caption === '' ? t('noCaption') : pickedImage.caption,
                'aria-label': t('captionLabel'),
              })),
            h('div', { className: 'aw-field' },
              h('div', { className: 'aw-fieldHead' },
                h('span', { className: 'aw-label' }, t('zhGloss'))),
              h('p', { className: 'aw-text aw-zhText' },
                pickedImage.caption === '' ? t('noCaption') : translatePrompt(pickedImage.caption))),
            h('div', { className: 'aw-panelActions' },
              h('button', {
                type: 'button',
                className: 'aw-button aw-buttonPrimary',
                disabled: pickedImage.caption === '',
                onClick: () => { runCompare(pickedImage) },
              }, t('compareStart')),
              h('span', { className: 'aw-genStatus' },
                comfy.reachable
                  ? t('comfyReady', { lora: preferences.lora === '' ? comfy.lora : preferences.lora })
                  : t('comfyOffline', { url: comfy.comfyUrl === '' ? '127.0.0.1:8188' : comfy.comfyUrl })))))

      const datasetView = h('div', { className: 'aw-main' },
        h('div', { className: 'aw-side' },
          h('div', { className: 'aw-sideHead' },
            h('h2', { className: 'aw-sideTitle' }, t('datasetTitle')),
            h('span', { className: 'aw-badge' }, dataset.root),
            h('span', { className: 'aw-spacer' })),
          h('div', { className: 'aw-rows' },
            dataset.status === 'loading'
              ? h('div', { className: 'aw-notice' }, t('datasetLoading'))
              : dataset.status === 'error'
                ? h('div', { className: 'aw-notice' },
                  h('span', { className: 'aw-noticeError' }, t('loadFailed', { message: dataset.root })))
                : datasetRows)),
        h('div', { className: 'aw-gridWrap' }, datasetGrid),
        datasetPanel)

      const favoriteImageKeys = new Set(favoriteImages.map(item => `${item.dir}/${item.subfolder}/${item.filename}`))
      const isSceneFavorite = scene => scene.filename !== ''
        && favoriteImageKeys.has(`${scene.dir ?? ''}/${scene.subfolder ?? ''}/${scene.filename}`)

      const sceneCard = (scene, index) => h('div', { key: index, className: 'aw-scene' },
        h('div', { className: 'aw-sceneHead' },
          h('span', { className: 'aw-sceneNo' }, `#${String(index + 1)}`),
          h('button', {
            type: 'button',
            className: 'aw-sceneStar',
            'data-on': isSceneFavorite(scene) ? 'true' : 'false',
            'aria-pressed': isSceneFavorite(scene) ? 'true' : 'false',
            'aria-label': isSceneFavorite(scene) ? t('favoriteRemove') : t('favoriteAdd'),
            title: isSceneFavorite(scene) ? t('favoriteRemove') : t('favoriteAdd'),
            onClick: () => {
              void toggleFavoriteEntry({
                dir: scene.dir ?? '',
                subfolder: scene.subfolder ?? '',
                filename: scene.filename,
                prompt: scene.prompt ?? '',
                negative: '',
                lora: currentStoryLora,
                strength: storyStrength,
                seed: typeof scene.seed === 'number' ? scene.seed : null,
                recordKey: story.id === '' ? null : `script:${story.id}:${String(index)}`,
                source: 'storyboard',
              })
            },
          }, h(StarGlyph, { size: 13, filled: isSceneFavorite(scene) })),
          h('span', { className: 'aw-spacer' }),
          h('span', { className: 'aw-count' }, scene.status === 'done'
            ? (scene.seed === null ? t('generatedImage') : `seed ${String(scene.seed)}`)
            : scene.status === 'error' ? t('sceneFailed') : t('sceneEmpty'))),
        scene.filename !== ''
          ? h('button', {
            type: 'button',
            className: 'aw-sceneImage',
            onClick: () => { setStoryZoom(outputImageUrl(scene)) },
          }, h(PreviewImage, { src: outputImageUrl(scene), alt: scene.prompt, t }))
          : h('div', { className: 'aw-sceneImage aw-sceneEmpty' },
            scene.status === 'error' ? (scene.error ?? t('sceneFailed')) : t('sceneEmpty')),
        scene.source === undefined || scene.source === '' ? null : h('p', { className: 'aw-sceneSource' }, scene.source),
        h('textarea', {
          className: 'aw-text aw-scenePromptEdit',
          value: scene.prompt,
          spellCheck: false,
          'aria-label': t('prompt'),
          onChange: (event) => { setScenePrompt(index, event.target.value) },
        }),
        h('p', { className: 'aw-sceneZh' }, translatePrompt(scene.prompt)),
        h('div', { className: 'aw-sceneActions' },
          h('button', {
            type: 'button',
            className: 'aw-button',
            disabled: storyRunning,
            onClick: () => { regenerateScene(index) },
          }, t('sceneAgain'))))

      const storySide = h('div', { className: 'aw-side aw-storySide' },
        h('div', { className: 'aw-sideHead' },
          h('h2', { className: 'aw-sideTitle' }, t('tabStory'))),
        h('div', { className: 'aw-storyLib' },
          h('select', {
            className: 'aw-select',
            value: story.id,
            'aria-label': t('storyLibrary'),
            onChange: (event) => {
              const found = library.find(item => item.id === event.target.value)
              if (found !== undefined) setStory(normalizeScript(found))
            },
          },
          h('option', { value: '' }, t('storyNewOption')),
          library.map(item => h('option', { key: item.id, value: item.id },
            `${typeof item.title === 'string' && item.title !== '' ? item.title : '未命名'} · ${String(Array.isArray(item.scenes) ? item.scenes.length : 0)}`))),
          h('button', {
            type: 'button',
            className: 'aw-button',
            onClick: () => { setStory({ ...blankScript(), id: '' }) },
          }, t('storyNewScript'))),
        h('div', { className: 'aw-storyForm' },
          h('input', {
            className: 'aw-input',
            type: 'text',
            value: story.title,
            placeholder: t('storyTitle'),
            'aria-label': t('storyTitle'),
            onChange: (event) => {
              const value = event.target.value
              setStory(previous => ({ ...previous, title: value }))
            },
          }),
          h('input', {
            className: 'aw-input',
            type: 'text',
            value: story.theme,
            placeholder: t('storyTheme'),
            'aria-label': t('storyTheme'),
            onChange: (event) => {
              const value = event.target.value
              setStory(previous => ({ ...previous, theme: value }))
            },
          }),
          h('input', {
            className: 'aw-input',
            type: 'text',
            value: story.prefix,
            placeholder: t('storyPrefix'),
            'aria-label': t('storyPrefix'),
            onChange: (event) => {
              const value = event.target.value
              setStory(previous => ({ ...previous, prefix: value }))
            },
          }),
          comfy.loras.length > 0 ? h('select', {
            className: 'aw-select aw-sourceSelect',
            value: currentStoryLora,
            'aria-label': t('loraLabel'),
            onChange: (event) => {
              const value = event.target.value
              const trigger = triggerForLora(value, comfy.lora, comfy.trigger)
              setStory(previous => ({ ...previous, lora: value, trigger }))
            },
          }, comfy.loras.map(name => h('option', { key: name, value: name }, name))) : null,
          h('div', { className: 'aw-range' },
            h('span', { className: 'aw-label' }, t('strengthLabel')),
            h('input', {
              type: 'range',
              min: 0.2,
              max: 1.4,
              step: 0.05,
              value: storyStrength,
              'aria-label': t('strengthLabel'),
              onChange: (event) => {
                const value = Number(event.target.value)
                setStory(previous => ({ ...previous, strength: value }))
              },
            }),
            h('span', { className: 'aw-rangeValue' }, storyStrength.toFixed(2))),
          h('input', {
            className: 'aw-input',
            type: 'text',
            value: storyTrigger,
            placeholder: t('triggerPlaceholder'),
            'aria-label': t('triggerLabel'),
            onChange: (event) => {
              const value = event.target.value
              setStory(previous => ({ ...previous, trigger: value }))
            },
          }),
          STORY_KEYWORD_GROUPS.map(group => h('div', { key: group.id, className: 'aw-storyGroup' },
            h('div', { className: 'aw-storyGroupTitle' }, group.label),
            h('div', { className: 'aw-storyChips' }, group.words.map(word => h('button', {
              key: word,
              type: 'button',
              className: 'aw-chip',
              'aria-pressed': story.keywords.includes(word) ? 'true' : 'false',
              onClick: () => { toggleKeyword(word) },
            }, word))))),
          h('div', { className: 'aw-storyActions' },
            h('input', {
              className: 'aw-input',
              type: 'text',
              value: customWord,
              placeholder: t('customKeyword'),
              'aria-label': t('customKeyword'),
              onChange: (event) => { setCustomWord(event.target.value) },
              onKeyDown: (event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addCustomKeyword()
                }
              },
            }),
            h('button', { type: 'button', className: 'aw-button', onClick: addCustomKeyword }, t('addKeyword')),
            h('button', { type: 'button', className: 'aw-button', onClick: randomizeKeywords }, t('randomize'))),
          h('div', { className: 'aw-storyActions' },
            h('select', {
              className: 'aw-select',
              value: '',
              'aria-label': t('presets'),
              onChange: (event) => { applyPreset(event.target.value) },
            },
            h('option', { value: '' }, t('presets')),
            presets.map(preset => h('option', { key: preset.name, value: preset.name }, preset.name))),
            h('button', { type: 'button', className: 'aw-button', onClick: savePreset }, t('savePreset'))),
          h('textarea', {
            className: 'aw-text aw-storyText',
            value: story.text,
            placeholder: t('storyHint'),
            'aria-label': t('storyScript'),
            onChange: (event) => {
              const value = event.target.value
              setStory(previous => ({ ...previous, text: value }))
            },
          }),
          h('div', { className: 'aw-storyActions' },
            h('button', {
              type: 'button',
              className: 'aw-button aw-buttonPrimary',
              disabled: storyBusy || storyRunning || (story.theme.trim() === '' && story.keywords.length === 0),
              onClick: generateScript,
            }, storyBusy ? t('storyAIBusy') : t('storyAI')),
            h('button', {
              type: 'button',
              className: 'aw-button',
              disabled: storyRunning || story.text.trim() === '',
              onClick: parseStory,
            }, t('storyParse')),
            h('button', {
              type: 'button',
              className: 'aw-button',
              disabled: storyRunning || story.text.trim() === '',
              onClick: runStory,
            }, storyRunning
              ? t('storyGenerating', { done: storyProgress, total: story.scenes.length })
              : t('storyGenerate')),
            h('span', { className: 'aw-count' }, t('imageCount', { count: story.scenes.length }))),
          h('div', { className: 'aw-storyActions' },
            h('span', { className: 'aw-label' }, t('storyShots')),
            h('input', {
              className: 'aw-input aw-countInput',
              type: 'number',
              min: 2,
              max: 200,
              value: story.shots,
              'aria-label': t('storyShots'),
              onChange: (event) => {
                const next = Number(event.target.value)
                if (Number.isFinite(next)) {
                  setStory(previous => ({ ...previous, shots: Math.min(200, Math.max(2, Math.trunc(next))) }))
                }
              },
            })),
          storyError === '' ? null : h('p', { className: 'aw-noticeError' }, storyError)))

      const storyFavorites = story.scenes.filter(isSceneFavorite)
      const visibleScenes = story.scenes
        .map((scene, index) => ({ scene, index }))
        .filter(entry => !storyFavOnly || entry.scene.favorite === true)

      const storyGrid = h('div', { className: 'aw-gridWrap' },
        h('div', { className: 'aw-sideHead' },
          h('h2', { className: 'aw-sideTitle' }, t('storyBoard')),
          h('button', {
            type: 'button',
            className: 'aw-chip',
            'aria-pressed': storyFavOnly ? 'true' : 'false',
            onClick: () => { setStoryFavOnly(value => !value) },
          }, h(StarGlyph, { size: 13, filled: storyFavOnly }),
          h('span', null, `${t('favoritesOnly')} ${String(storyFavorites.length)}`)),
          h('span', { className: 'aw-spacer' }),
          story.title === '' ? null : h('span', { className: 'aw-count' }, story.title)),
        storyRunning ? h(LoadingBar, { label: t('storyGenerating', { done: storyProgress, total: story.scenes.length }) }) : null,
        visibleScenes.length === 0
          ? h('div', { className: 'aw-empty' }, t('storyEmpty'))
          : h('div', { className: 'aw-storyGrid' }, visibleScenes.map(entry => sceneCard(entry.scene, entry.index))))

      const storyView = h('div', { className: 'aw-main' }, storySide, storyGrid)

      const trashImageUrl = item => `${ROUTE}/trash-image?dir=${encodeURIComponent(item.dir ?? '')}`
        + `&subfolder=${encodeURIComponent(item.subfolder ?? '')}`
        + `&filename=${encodeURIComponent(item.filename)}&v=${encodeURIComponent(item.mtime ?? '')}`

      /** Drop one entry from the local trash list without reloading it. */
      const dropTrashItem = (item) => {
        setTrash(previous => ({
          ...previous,
          items: previous.items.filter(entry => !(
            entry.dir === item.dir
            && entry.subfolder === item.subfolder
            && entry.filename === item.filename)),
        }))
      }

      /** Restore or permanently delete one trashed file. */
      const actOnTrash = async (action, item) => {
        try {
          const response = await fetch(`${ROUTE}/${action}`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ dir: item.dir, subfolder: item.subfolder, filename: item.filename }),
          })
          if (!response.ok) throw new Error(String(response.status))
          dropTrashItem(item)
          setPickedTrash(null)
        } catch {
          loadTrash()
        }
      }

      const trashView = h('div', { className: 'aw-main' },
        h('div', { className: 'aw-gridWrap' },
          h('div', { className: 'aw-sideHead' },
            h('h2', { className: 'aw-sideTitle' }, t('tabTrash')),
            h('span', { className: 'aw-badge' }, String(trash.items.length)),
            h('span', { className: 'aw-spacer' }),
            trash.items.length === 0 ? null : h('button', {
              type: 'button',
              className: 'aw-chip',
              onClick: () => {
                if (!window.confirm(t('trashEmptyConfirm'))) return
                fetch(`${ROUTE}/trash-empty`, { method: 'POST' }).then(() => {
                  setTrash({ status: 'done', items: [], error: '' })
                  setPickedTrash(null)
                }).catch(() => { loadTrash() })
              },
            }, t('trashEmptyAll'))),
          trash.status === 'loading'
            ? h(LoadingBar, { label: t('tabTrash') })
            : trash.status === 'error'
              ? h('div', { className: 'aw-notice' }, h('span', { className: 'aw-noticeError' }, trash.error))
              : trash.items.length === 0
                ? h('div', { className: 'aw-empty' }, t('trashEmpty'))
                : h('div', { className: 'aw-grid' }, trash.items.map(item => h('div', {
                  key: `${item.dir}/${item.subfolder}/${item.filename}`,
                  className: 'aw-tile',
                },
                h('button', {
                  type: 'button',
                  className: 'aw-thumb',
                  title: item.filename,
                  'aria-current': pickedTrash !== null
                    && pickedTrash.dir === item.dir
                    && pickedTrash.subfolder === item.subfolder
                    && pickedTrash.filename === item.filename ? 'true' : 'false',
                  onClick: () => { setPickedTrash(item) },
                }, h(PreviewImage, { src: trashImageUrl(item), alt: item.filename, t })),
                h('div', { className: 'aw-tileId' }, h('span', { title: item.filename }, item.filename)))))),
        h('div', {
          className: 'aw-resizer',
          role: 'separator',
          'aria-orientation': 'vertical',
          title: t('dragResize'),
          onMouseDown: startPanelResize,
        }),
        h('aside', {
          className: 'aw-panel',
          style: { width: `${panelWidth}px` },
          'aria-label': t('tabTrash'),
        },
        h('div', { className: 'aw-panelHead' },
          h('h2', { className: 'aw-panelTitle' }, t('tabTrash')),
          h('span', { className: 'aw-spacer' }),
          h('button', {
            type: 'button',
            className: 'aw-iconBtn',
            title: t('fullscreen'),
            'aria-label': t('fullscreen'),
            onClick: fullscreenPanel,
          }, h(ExpandGlyph, { size: 15 }))),
        pickedTrash === null
          ? h('div', { className: 'aw-hint' }, h('span', null, t('trashPick')))
          : h(React.Fragment, null,
            h(PreviewImage, {
              className: 'aw-datasetImage',
              src: trashImageUrl(pickedTrash),
              alt: pickedTrash.filename,
              t,
            }),
            h('div', { className: 'aw-meta' },
              h('span', null, pickedTrash.filename),
              h('span', null, pickedTrash.mtime)),
            h('div', { className: 'aw-panelActions' },
              h('button', {
                type: 'button',
                className: 'aw-button',
                onClick: () => { void actOnTrash('trash-restore', pickedTrash) },
              }, t('restoreItem')),
              h('button', {
                type: 'button',
                className: 'aw-button',
                onClick: () => { void actOnTrash('trash-purge', pickedTrash) },
              }, t('purgeItem'))))))

      const favoriteUrl = item => `${ROUTE}/output-image?dir=${encodeURIComponent(item.dir ?? '')}`
        + `&subfolder=${encodeURIComponent(item.subfolder ?? '')}`
        + `&filename=${encodeURIComponent(item.filename)}&v=${encodeURIComponent(item.createdAt ?? '')}`

      const favoritesView = h('div', { className: 'aw-main' },
        h('div', { className: 'aw-gridWrap' },
          h('div', { className: 'aw-sideHead' },
            h('h2', { className: 'aw-sideTitle' }, t('tabFavorites')),
            h('span', { className: 'aw-badge' }, String(favoriteImages.length)),
            h('span', { className: 'aw-spacer' })),
          favoriteImages.length === 0
            ? h('div', { className: 'aw-empty' }, t('favEmpty'))
            : h('div', { className: 'aw-grid' }, favoriteImages.map(item => h('div', {
              key: item.id,
              className: 'aw-tile',
            },
            h('button', {
              type: 'button',
              className: 'aw-thumb',
              title: item.filename,
              'aria-current': pickedFavorite !== null && pickedFavorite.id === item.id ? 'true' : 'false',
              onClick: () => { setPickedFavorite(item) },
            }, h(PreviewImage, { src: favoriteUrl(item), alt: item.filename, t })),
            h('div', { className: 'aw-tileId' },
              h('span', null, typeof item.prompt === 'string' && item.prompt !== '' ? item.prompt.slice(0, 24) : item.filename)))))),
        h('div', {
          className: 'aw-resizer',
          role: 'separator',
          'aria-orientation': 'vertical',
          title: t('dragResize'),
          onMouseDown: startPanelResize,
        }),
        h('aside', {
          className: 'aw-panel',
          style: { width: `${panelWidth}px` },
          'aria-label': t('tabFavorites'),
        },
          h('div', { className: 'aw-panelHead' },
            h('h2', { className: 'aw-panelTitle' }, t('tabFavorites')),
            h('span', { className: 'aw-spacer' }),
            h('span', { className: 'aw-panelKicker' }, pickedFavorite === null ? '' : pickedFavorite.filename),
            h('button', {
              type: 'button',
              className: 'aw-iconBtn',
              title: t('fullscreen'),
              'aria-label': t('fullscreen'),
              onClick: fullscreenPanel,
            }, h(ExpandGlyph, { size: 15 }))),
          pickedFavorite === null
            ? h('div', { className: 'aw-hint' }, h('span', null, t('favPick')))
            : h(React.Fragment, null,
              h(PreviewImage, {
                className: 'aw-datasetImage',
                src: favoriteUrl(pickedFavorite),
                alt: pickedFavorite.filename,
                t,
              }),
              h('div', { className: 'aw-meta' },
                pickedFavorite.lora !== '' ? h('span', null, `${t('loraLabel')}: ${pickedFavorite.lora}`) : null,
                typeof pickedFavorite.strength === 'number' ? h('span', null, `${t('strengthLabel')}: ${pickedFavorite.strength}`) : null,
                typeof pickedFavorite.seed === 'number' ? h('span', null, `${t('seedLabel')}: ${String(pickedFavorite.seed)}`) : null),
              h('div', { className: 'aw-field' },
                h('div', { className: 'aw-fieldHead' },
                  h('span', { className: 'aw-label' }, t('prompt')),
                  h('span', { className: 'aw-spacer' }),
                  h('button', {
                    type: 'button',
                    className: 'aw-button',
                    disabled: pickedFavorite.prompt === '',
                    onClick: () => { handleCopy('favorite', pickedFavorite.prompt) },
                  }, copied === 'favorite' ? t('copied') : t('copyPrompt'))),
                h('textarea', {
                  className: 'aw-text',
                  readOnly: true,
                  spellCheck: false,
                  value: pickedFavorite.prompt,
                  'aria-label': t('prompt'),
                })),
              pickedFavorite.negative === '' ? null : h('div', { className: 'aw-field' },
                h('div', { className: 'aw-fieldHead' }, h('span', { className: 'aw-label' }, t('negative'))),
                h('textarea', {
                  className: 'aw-text aw-textShort',
                  readOnly: true,
                  spellCheck: false,
                  value: pickedFavorite.negative,
                  'aria-label': t('negative'),
                })),
              h('div', { className: 'aw-panelActions' },
                h('button', {
                  type: 'button',
                  className: 'aw-button',
                  onClick: () => {
                    void toggleFavoriteEntry(pickedFavorite)
                    setPickedFavorite(null)
                  },
                }, t('favoriteRemove'))))))
      const body = tab === 'board'
        ? h('div', { className: 'aw-main' }, side, canvas, panel)
        : tab === 'outputs'
          ? outputsView
          : tab === 'dataset'
            ? datasetView
            : tab === 'story'
              ? storyView
              : tab === 'ideas'
                ? ideas
                : tab === 'trash'
                  ? trashView
                  : tab === 'favorites'
                    ? favoritesView
                    : grid

      const activeSource = sources.find(source => source.id === preferences.source) ?? null
      const recordsLoading = records.status === 'loading'
        ? h(LoadingBar, { label: t('loadingRecords', { label: activeSource === null ? t('records') : activeSource.label }) })
        : null

      const overlay = zoomed && selected !== null
        ? h('div', {
          className: 'aw-lightbox',
          role: 'dialog',
          'aria-modal': 'true',
          onClick: () => { setZoomed(false) },
        },
        h('img', { src: stageUrl, alt: selected.file !== '' ? selected.file : selected.id }),
        h('button', {
          type: 'button',
          className: 'aw-lightboxClose',
          'aria-label': t('closeImage'),
          title: t('closeImage'),
          onClick: (event) => { event.stopPropagation(); setZoomed(false) },
        }, h(CloseGlyph, { size: 18 })))
        : null
      const outputOverlay = outputZoom && picked !== null
        ? h('div', {
          className: 'aw-lightbox',
          role: 'dialog',
          'aria-modal': 'true',
          onClick: () => { setOutputZoom(false) },
        },
        h('img', { src: outputUrl(picked.item), alt: picked.item.filename }),
        h('button', {
          type: 'button',
          className: 'aw-lightboxClose',
          'aria-label': t('closeImage'),
          title: t('closeImage'),
          onClick: (event) => { event.stopPropagation(); setOutputZoom(false) },
        }, h(CloseGlyph, { size: 18 })))
        : null

      const viewerOverlay = viewerUrl === null ? null : h('div', {
        ref: viewerRef,
        className: 'aw-lightbox',
        role: 'dialog',
        'aria-modal': 'true',
        onClick: () => { setViewerIndex(null) },
      },
      h('img', {
        src: viewerUrl,
        alt: viewerResult.filename,
        onClick: (event) => { event.stopPropagation() },
      }),
      panelResults.length > 1 && h('button', {
        type: 'button',
        className: 'aw-viewerNav',
        'data-side': 'left',
        title: t('prev'),
        'aria-label': t('prev'),
        onClick: (event) => { event.stopPropagation(); moveViewer(-1) },
      }, h(ChevronGlyph, { size: 22, direction: 'left' })),
      panelResults.length > 1 && h('button', {
        type: 'button',
        className: 'aw-viewerNav',
        'data-side': 'right',
        title: t('next'),
        'aria-label': t('next'),
        onClick: (event) => { event.stopPropagation(); moveViewer(1) },
      }, h(ChevronGlyph, { size: 22, direction: 'right' })),
      h('div', { className: 'aw-viewerFoot' },
        h('span', null, `${String(viewerIndex + 1)} / ${String(panelResults.length)}`),
        h('span', { className: 'aw-spacer' }),
        h('button', {
          type: 'button',
          className: 'aw-chip',
          onClick: (event) => { event.stopPropagation(); toggleFullscreen(viewerRef.current) },
        }, fullscreen ? t('exitFullscreen') : t('fullscreen')),
        h('span', null, viewerResult.seed === null ? viewerResult.filename : `seed ${String(viewerResult.seed)}`)),
      h('button', {
        type: 'button',
        className: 'aw-lightboxClose',
        'aria-label': t('closeImage'),
        title: t('closeImage'),
        onClick: (event) => { event.stopPropagation(); setViewerIndex(null) },
      }, h(CloseGlyph, { size: 18 })))

      const compareOverlay = compare.status === 'idle' || compare.item === null ? null : h('div', {
        className: 'aw-compare',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': t('compareTitle'),
      },
      h('header', { className: 'aw-compareHead' },
        h('strong', null, t('compareTitle')),
        h('span', { className: 'aw-spacer' }),
        h('button', {
          type: 'button',
          className: 'aw-button',
          onClick: () => { setCompare({ status: 'idle', error: '', item: null, result: null, seed: null }) },
        }, t('close'))),
      h('div', { className: 'aw-compareBody' },
        h('figure', null,
          h('img', {
            src: typeof compare.item.imageUrl === 'string' && compare.item.imageUrl !== ''
              ? compare.item.imageUrl
              : `${ROUTE}/dataset-image?path=${encodeURIComponent(compare.item.path)}`,
            alt: compare.item.name,
          }),
          h('figcaption', null,
            `${t('trainingImage')} · ${compare.item.width === null || compare.item.width === undefined ? '?' : String(compare.item.width)} × ${compare.item.height === null || compare.item.height === undefined ? '?' : String(compare.item.height)}`)),
        h('figure', null,
          compare.status === 'running'
            ? h('div', { className: 'aw-comparePane' }, h(LoadingBar, { label: t('generating') }))
            : compare.status === 'error'
              ? h('div', { className: 'aw-comparePane' }, h('span', { className: 'aw-noticeError' }, compare.error))
              : h('img', { src: outputImageUrl(compare.result), alt: t('generatedImage') }),
          h('figcaption', null,
            compare.status === 'done'
              ? `${t('generatedImage')}${compare.seed === null ? '' : ` · seed ${String(compare.seed)}`}`
              : t('generatedImage')))),
      h('footer', { className: 'aw-compareFoot' },
        h('span', null, String(compare.item.caption ?? '').slice(0, 140)),
        h('span', { className: 'aw-spacer' }),
        h('button', {
          type: 'button',
          className: 'aw-button',
          disabled: compare.status === 'running' || compare.item.caption === '',
          onClick: () => { runCompare(compare.item) },
        }, t('compareAgain'))))

      const storyOverlay = storyZoom === null ? null : h('div', {
        className: 'aw-lightbox',
        role: 'dialog',
        'aria-modal': 'true',
        onClick: () => { setStoryZoom(null) },
      },
      h('img', { src: storyZoom, alt: '' }),
      h('button', {
        type: 'button',
        className: 'aw-lightboxClose',
        'aria-label': t('closeImage'),
        title: t('closeImage'),
        onClick: (event) => { event.stopPropagation(); setStoryZoom(null) },
      }, h(CloseGlyph, { size: 18 })))

      return h('section', { className: 'aw-page', 'aria-label': t('title') },
        top,
        toolbar,
        recordsLoading,
        body,
        overlay,
        outputOverlay,
        viewerOverlay,
        compareOverlay,
        storyOverlay)
    }

    /** The sidebar row's gallery glyph, drawn at the size the sidebar asks for. */
    function GalleryGlyph({ size }) {
      const s = typeof size === 'number' && Number.isFinite(size) ? size : 20
      return h('svg', {
        width: s, height: s, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true',
      },
      h('rect', {
        x: 8.5, y: 8.5, width: 11, height: 11, rx: 2.4,
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7,
      }),
      h('path', {
        d: 'M15.5 5.6H6.9A1.9 1.9 0 0 0 5 7.5v8.6',
        fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round',
      }))
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        const locale = ctx.locale
        let t = key => key
        try {
          ctx.effect(
            () => locale.register(NS, { en: EN, zh: ZH }),
            'annerose-workbench: dictionary',
          )
          t = locale.bind(NS)
        } catch (error) {
          console.warn('annerose-workbench: dictionary registration failed:', error)
        }
        ctx.effect(() => {
          const style = document.createElement('style')
          style.id = STYLE_ID
          style.textContent = CSS
          document.head.appendChild(style)
          return () => {
            style.remove()
          }
        }, 'annerose-workbench: styles')

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ onClose: () => { ctx.layout.selectPanel(null) } }),
        }, Workbench))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 30,
          locale: NS,
          label: () => t('panel'),
        }, GalleryGlyph))
      },
    }
  },
})
