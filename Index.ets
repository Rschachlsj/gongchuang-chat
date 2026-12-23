import { http } from '@kit.NetworkKit'

interface ChatLine {
  id: number
  name: string
  text: string
  agent: boolean
}

interface Snapshot {
  token: string
  repo: string
  messages: ChatLine[]
  cursor: number
  items: Task[]
  error: string
}

interface Task {
  number: number
  type: string
  title: string
}

@Entry
@Component
struct Index {
  @State endpoint: string = ''
  @State alias: string = ''
  @State invite: string = ''
  @State joined: boolean = false
  @State message: string = ''
  @State hint: string = ''
  @State repo: string = ''
  @State lines: ChatLine[] = []
  @State tasks: Task[] = []
  @State showTasks: boolean = false
  @State busy: boolean = false
  private token: string = ''
  private cursor: number = 0
  private timer: number = -1
  private polling: boolean = false
  private scroller: Scroller = new Scroller()

  private async api(path: string, body: string = ''): Promise<Snapshot> {
    const req = http.createHttp()
    const options: http.HttpRequestOptions = {
      method: body ? http.RequestMethod.POST : http.RequestMethod.GET,
      header: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + this.token },
      expectDataType: http.HttpDataType.STRING, usingCache: false, connectTimeout: 5000, readTimeout: 12000
    }
    if (body) {
      options.extraData = body
    }
    try {
      const response = await req.request(this.endpoint + '/api/' + path, options)
      if (response.responseCode === 401) {
        this.reset()
        throw new Error('请重新加入')
      }
      const data = JSON.parse(response.result as string) as Snapshot
      if (response.responseCode >= 300) {
        throw new Error(data.error)
      }
      return data
    } catch (err) {
      throw new Error('请求未完成')
    } finally {
      req.destroy()
    }
  }

  private async poll(): Promise<void> {
    if (this.polling || !this.joined) return
    this.polling = true
    const key = this.token
    try {
      const state = await this.api('room?after=' + this.cursor)
      if (this.token !== key) return
      if (state.messages.length > 0) {
        this.lines = this.lines.concat(state.messages).slice(-100)
        this.cursor = state.cursor
        if (!this.showTasks) {
          setTimeout(() => { if (this.joined && !this.showTasks) this.scroller.scrollEdge(Edge.Bottom) }, 60)
        }
      }
      if (this.hint === '网络不稳定，正在重试') this.hint = ''
    } catch {
      this.hint = this.joined ? '网络不稳定，正在重试' : '会话已失效，请重新加入'
    } finally {
      this.polling = false
    }
  }

  private start(): void {
    if (this.joined && this.timer < 0) {
      this.poll()
      this.timer = setInterval(() => { this.poll() }, 1800)
    }
  }

  private stop(): void {
    if (this.timer >= 0) clearInterval(this.timer)
    this.timer = -1
  }

  onPageShow(): void { this.start() }
  onPageHide(): void { this.stop() }
  aboutToDisappear(): void { this.stop() }

  private reset(): void {
    this.stop()
    this.token = ''
    this.joined = false
    this.cursor = 0
    this.lines = []
    this.tasks = []
    this.showTasks = false
    this.message = ''
    this.hint = ''
    this.invite = ''
  }

  private async join(): Promise<void> {
    this.endpoint = this.endpoint.trim().replace(/\/$/, '')
    if (!/^https:\/\/[a-zA-Z0-9.-]+(:[0-9]{1,5})?$/.test(this.endpoint) || !this.alias.trim() || !this.invite.trim()) {
      this.hint = '请输入可信的 HTTPS 房间根地址、昵称和邀请码'
      return
    }
    this.busy = true
    try {
      const data = await this.api('join', JSON.stringify({name:this.alias.trim(), invite:this.invite.trim().toUpperCase()}))
      this.token = data.token
      this.repo = data.repo
      this.alias = this.alias.trim()
      this.invite = ''
      this.hint = ''
      this.joined = true
      this.start()
    } catch {
      this.hint = '未加入，请检查服务地址、邀请码和昵称是否已被占用'
    } finally {
      this.busy = false
    }
  }

  private async send(): Promise<void> {
    const text = this.message.trim()
    if (!text || !this.joined) return
    this.busy = true
    try {
      await this.api('send', JSON.stringify({text:text}))
      if (this.message.trim() === text) this.message = ''
      this.hint = ''
      await this.poll()
    } catch {
      this.hint = '消息未发送，请稍后重试'
    } finally {
      this.busy = false
    }
  }

  private async board(): Promise<void> {
    this.showTasks = !this.showTasks
    if (!this.showTasks) return
    this.busy = true
    this.hint = '正在读取 GitHub'
    try {
      const result = await this.api('github')
      this.tasks = result.items
      this.hint = this.tasks.length > 0 ? '' : '暂无开放任务'
    } catch {
      this.hint = '读取失败，聊天仍可用'
    } finally {
      this.busy = false
    }
  }

  build() {
    Column({space:14}) {
      Row() {
        Text('共创chat').fontSize(24).fontWeight(FontWeight.Bold).fontColor('#096A5C')
        Blank()
        if (this.joined) {
          Button(this.showTasks ? '返回群聊' : 'GitHub').fontSize(14).backgroundColor('#096A5C')
            .enabled(!this.busy).onClick(() => { this.board() })
          Button('退出').margin({left:8}).fontSize(14).backgroundColor('#E3EBEA').fontColor('#1A3733')
            .enabled(!this.busy).onClick(() => { this.api('leave','{}').catch(() => {}); this.reset() })
        }
      }.width('100%')
      if (this.hint) {
        Text(this.hint).fontSize(14).fontColor('#8B461A').width('100%')
      }
      if (!this.joined) {
        Scroll() {
          Column({space:14}) {
            Text('加入项目群').fontSize(25).fontWeight(FontWeight.Bold).width('100%').margin({top:24})
            TextInput({placeholder:'https://房间服务域名',text:this.endpoint}).onChange(v => { this.endpoint = v })
            TextInput({placeholder:'你的昵称',text:this.alias}).maxLength(16).onChange(v => { this.alias = v })
            TextInput({placeholder:'房间邀请码',text:this.invite}).type(InputType.Password).onChange(v => { this.invite = v })
            Button('进入群聊').width('100%').backgroundColor('#096A5C').enabled(!this.busy).onClick(() => { this.join() })
            Text('需连接你信任的房间服务。仅保留最近 100 条消息，请勿发送敏感内容。').fontSize(14).fontColor('#596E75')
          }.width('100%').constraintSize({maxWidth:520})
        }.layoutWeight(1)
      } else if (this.showTasks) {
        Text(this.repo).fontColor('#096A5C').copyOption(CopyOptions.InApp)
        List({space:12}) {
          ForEach(this.tasks,(task:Task) => {
            ListItem() {
              Text(task.type + ' #' + task.number + '\n' + task.title).width('100%').padding(14)
                .backgroundColor(Color.White).borderRadius(12).copyOption(CopyOptions.InApp)
            }
          },(task:Task) => task.number.toString())
        }.layoutWeight(1).width('100%')
      } else {
        List({space:12,scroller:this.scroller}) {
          ForEach(this.lines,(line:ChatLine) => {
            ListItem() {
              Column({space:6}) {
                Text(line.name + (line.agent ? ' · AI' : '')).fontSize(13).fontColor('#096A5C')
                Text(line.text).fontSize(16).copyOption(CopyOptions.InApp)
              }.alignItems(HorizontalAlign.Start).padding(14).width('100%').borderRadius(14)
                .backgroundColor(line.name === this.alias ? '#DAF3E9' : '#FFFFFF')
            }
          },(line:ChatLine) => line.id.toString())
        }.layoutWeight(1).width('100%')
        Row({space:10}) {
          TextInput({text:this.message,placeholder:'发消息或 @助手 提问'}).layoutWeight(1)
            .maxLength(2000).onChange(v => { this.message = v })
          Button('发送').backgroundColor('#096A5C').enabled(!this.busy).onClick(() => { this.send() })
        }.width('100%')
      }
    }.width('100%').height('100%').padding({left:18,right:18,top:48,bottom:32}).backgroundColor('#F4F7F7')
  }
}
