<script setup lang="ts">
import type { Component } from "vue";
import { ref, onMounted, onUnmounted, nextTick } from "vue";
import {
  ChatDotRound,
  Check,
  Close,
  Collection,
  Connection,
  Cpu,
  DataLine,
  Document,
  EditPen,
  Key,
  Link,
  Lock,
  Menu,
  Message,
  Monitor,
  Platform,
  Service,
  SetUp,
  SwitchButton,
  TrendCharts,
} from "@element-plus/icons-vue";
const heroImage = "https://tos.huotuiai.com/service-ai/images/hero-dashboard.png";
const workflowImage = "https://tos.huotuiai.com/service-ai/images/workflow-overview.png";
const channelImage = "https://tos.huotuiai.com/service-ai/images/channel-config.png";
const recordsImage = "https://tos.huotuiai.com/service-ai/images/reply-records.png";
const knowledgeImage = "https://tos.huotuiai.com/service-ai/images/knowledge-base.png";
const launchImage = "https://tos.huotuiai.com/service-ai/images/launch-steps.png";
const usecaseGongzhonghaoImage = "https://tos.huotuiai.com/service-ai/images/scenario-wechat.png";
const usecaseCompareImage = "https://tos.huotuiai.com/service-ai/images/scenario-comparison.png";

type IconItem = {
  icon: Component;
};

type NavItem = {
  label: string;
  href: string;
};

type ValueCard = IconItem & {
  title: string;
  body: string;
  accent: "blue" | "cyan" | "green";
};

type FeatureCard = IconItem & {
  title: string;
  body: string;
  status: string;
};

type ProductShot = {
  image: string;
  label: string;
  title: string;
  body: string;
  size: "wide" | "standard";
  width: number;
  height: number;
};

type StepItem = IconItem & {
  title: string;
  body: string;
};

type DeployItem = IconItem & {
  title: string;
  detail: string;
};

type UseCase = {
  title: string;
  body: string;
};

const isMenuOpen = ref(false);

const deployHref = "#deployment";

// Lightbox
const previewSrc = ref("");
const previewAlt = ref("");
const previewOpen = ref(false);

const openPreview = (src: string, alt: string) => {
  previewSrc.value = src;
  previewAlt.value = alt;
  previewOpen.value = true;
  document.body.style.overflow = "hidden";
};

const closePreview = () => {
  previewOpen.value = false;
  document.body.style.overflow = "";
};

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === "Escape") closePreview();
};

const navItems: NavItem[] = [
  { label: "产品实拍", href: "#screenshots" },
  { label: "能力闭环", href: "#workflow" },
  { label: "上线步骤", href: "#launch" },
  { label: "安全可控", href: "#deployment" },
];

const tags = ["公众号/服务号接入", "FAQ 检索", "OpenAI Compatible", "人工兜底"];

// const stats = [
//   { label: '核心模块', value: '6' },
//   { label: '上线步骤', value: '4' },
//   { label: '链路节点', value: '7' },
//   { label: '服务架构', value: 'Docker' }
// ];

const valueCards: ValueCard[] = [
  {
    icon: TrendCharts,
    title: "老板看得懂",
    body: "用真实后台图展示渠道、机器人、知识库和回复记录，不靠抽象概念解释产品。",
    accent: "blue",
  },
  {
    icon: SetUp,
    title: "运营配得动",
    body: "机器人、提示词、知识库和模型供应商分层配置，客服策略不需要写死在代码里。",
    accent: "cyan",
  },
  {
    icon: DataLine,
    title: "问题追得到",
    body: "每次回复、兜底类型、人工介入和错误信息都有记录，方便复盘服务质量。",
    accent: "green",
  },
];

const featureCards: FeatureCard[] = [
  {
    icon: Connection,
    title: "渠道管理",
    body: "配置公众号/服务号接入信息、回调地址、启停状态和绑定机器人。",
    status: "可接入",
  },
  {
    icon: Service,
    title: "机器人管理",
    body: "维护欢迎语、默认回复、人工联系方式、回复模式和 AI 启用状态。",
    status: "可运营",
  },
  {
    icon: Cpu,
    title: "模型管理",
    body: "配置 OpenAI Compatible 模型供应商、模型名称和调用能力。",
    status: "可切换",
  },
  {
    icon: EditPen,
    title: "提示词管理",
    body: "维护不同场景下的提示词版本，让回复风格和边界更可控。",
    status: "可配置",
  },
  {
    icon: Collection,
    title: "知识库管理",
    body: "维护 FAQ 问答内容，让常见问题有标准答案可命中。",
    status: "可维护",
  },
  {
    icon: ChatDotRound,
    title: "回复记录",
    body: "查看用户消息、AI 回复、失败原因、兜底类型和是否需要人工介入。",
    status: "可追踪",
  },
];

const productShots: ProductShot[] = [
  {
    image: workflowImage,
    label: "完整闭环",
    title: "用户消息进入后，每一步都有后台承接",
    body: "渠道、机器人、FAQ、提示词、模型回复、人工兜底和记录沉淀被串成一条可解释链路。",
    size: "wide",
    width: 1693,
    height: 929,
  },
  {
    image: channelImage,
    label: "渠道接入",
    title: "公众号/服务号接入配置清楚可见",
    body: "回调地址、渠道状态、绑定机器人等关键配置可直接在后台维护。",
    size: "standard",
    width: 1536,
    height: 1024,
  },
  {
    image: knowledgeImage,
    label: "知识库",
    title: "FAQ 可维护、可命中、可追溯",
    body: "标准问题集中维护，用户提问命中后再生成回复，降低自由发挥风险。",
    size: "standard",
    width: 1536,
    height: 1024,
  },
  {
    image: recordsImage,
    label: "回复记录",
    title: "每一次服务结果都能复盘",
    body: "用户问题、AI 回复、兜底类型、人工介入和错误信息统一沉淀。",
    size: "wide",
    width: 1536,
    height: 1024,
  },
];

const launchSteps: StepItem[] = [
  {
    icon: Platform,
    title: "安装系统",
    body: "启动数据库、后端服务和管理后台。",
  },
  { icon: Cpu, title: "配置模型", body: "接入兼容模型供应商和调用参数。" },
  {
    icon: Service,
    title: "配置机器人",
    body: "绑定提示词、知识库和人工兜底策略。",
  },
  {
    icon: Connection,
    title: "接入公众号",
    body: "配置回调地址并开始接收消息。",
  },
];

const deployItems: DeployItem[] = [
  {
    icon: Platform,
    title: "Docker Compose 部署",
    detail: "统一拉起数据库、服务端与后台前端。",
  },
  {
    icon: Collection,
    title: "PostgreSQL / pgvector",
    detail: "面向 FAQ 检索和后续向量检索升级。",
  },
  {
    icon: Monitor,
    title: "Vue3 管理后台",
    detail: "运营人员可以完成关键客服链路配置。",
  },
  {
    icon: SwitchButton,
    title: "NestJS + Prisma 服务端",
    detail: "接口、鉴权、数据访问与业务模块清晰拆分。",
  },
  {
    icon: Lock,
    title: "JWT 后台鉴权",
    detail: "后台接口统一鉴权，限制未授权访问。",
  },
  {
    icon: Key,
    title: "AES-256-GCM 加密",
    detail: "模型密钥等敏感配置加密保存。",
  },
];

const useCases: UseCase[] = [
  {
    title: "本地生活与预约服务",
    body: "营业时间、价格、地址、预约方式先由 AI 回复，复杂需求再转人工。",
  },
  {
    title: "课程咨询与轻转化",
    body: "课程内容、适合人群、价格区间和报名方式可以保持统一口径。",
  },
  {
    title: "售前 FAQ 与基础售后",
    body: "发货、退款、使用说明、服务流程等高频问题可沉淀为标准答案。",
  },
];

let scrollObserver: IntersectionObserver | null = null;
let revealFallback: ReturnType<typeof setTimeout> | null = null;

const closeMenu = () => {
  isMenuOpen.value = false;
};

const handleImageLoad = (event: Event) => {
  const img = event.target as HTMLImageElement;
  img.classList.add("loaded");
};

onMounted(() => {
  document.addEventListener("keydown", handleKeydown);

  nextTick(() => {
    const revealEls = document.querySelectorAll(".scroll-reveal");

    scrollObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            scrollObserver?.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -5% 0px" },
    );

    revealEls.forEach((el) => {
      scrollObserver?.observe(el);
    });

    // 兜底：3 秒后强制显示所有 scroll-reveal 元素，防止移动端 Observer 未触发
    revealFallback = setTimeout(() => {
      revealEls.forEach((el) => {
        if (!el.classList.contains("is-visible")) {
          el.classList.add("is-visible");
        }
      });
    }, 3000);
  });
});

onUnmounted(() => {
  document.removeEventListener("keydown", handleKeydown);
  scrollObserver?.disconnect();
  if (revealFallback) clearTimeout(revealFallback);
});
</script>

<template>
  <div class="intro-page">
    <header class="intro-nav">
      <a
        class="intro-nav__brand"
        href="#top"
        aria-label="AI 客服中台首页"
        @click="closeMenu"
      >
        <span class="intro-nav__brand-icon">
          <Monitor />
        </span>
        <span>AI 客服中台</span>
      </a>

      <button
        class="intro-nav__toggle"
        type="button"
        aria-label="切换导航菜单"
        :aria-expanded="isMenuOpen"
        @click="isMenuOpen = !isMenuOpen"
      >
        <component :is="isMenuOpen ? Close : Menu" />
      </button>

      <nav
        class="intro-nav__links"
        :class="{ 'intro-nav__links--open': isMenuOpen }"
        aria-label="页面导航"
      >
        <a
          v-for="item in navItems"
          :key="item.href"
          :href="item.href"
          @click="closeMenu"
        >
          {{ item.label }}
        </a>
      </nav>
    </header>

    <main id="top">
      <section class="intro-hero section-shell">
        <div class="intro-hero__copy scroll-reveal reveal-fade">
          <div class="intro-eyebrow">
            <span></span>
            AI 客服解决方案
          </div>
          <h1>AI 客服中台</h1>
          <p>
            不是概念演示，而是一套能接公众号、能配机器人、能维护知识库、能追踪回复结果的
            AI 客服管理后台。
          </p>
          <div class="intro-hero__tags" aria-label="产品关键词">
            <span v-for="tag in tags" :key="tag">
              <Check />
              {{ tag }}
            </span>
          </div>
          <div class="intro-hero__actions">
            <a class="intro-button intro-button--secondary" href="#screenshots">
              <Link />
              看产品实拍
            </a>
          </div>
        </div>

        <figure class="hero-shot scroll-reveal reveal-up">
          <img
            :src="heroImage"
            alt="AI 客服中台首页数据概览与回复记录展示"
            width="1536"
            height="1024"
            @load="handleImageLoad"
            @click="
              openPreview(heroImage, 'AI 客服中台首页数据概览与回复记录展示')
            "
          />
        </figure>
      </section>

      <section
        class="value-section section-shell"
        aria-labelledby="value-title"
      >
        <div class="section-heading">
          <p>核心价值</p>
          <h2 id="value-title">看得见的能力，配得动的运营</h2>
        </div>
        <div class="value-grid">
          <article
            v-for="(item, index) in valueCards"
            :key="item.title"
            class="value-card scroll-reveal reveal-fade"
            :class="`value-card--${item.accent}`"
            :data-delay="index + 1"
          >
            <span class="value-card__icon">
              <component :is="item.icon" />
            </span>
            <h3>{{ item.title }}</h3>
            <p>{{ item.body }}</p>
          </article>
        </div>
      </section>

      <section id="workflow" class="workflow-section">
        <div class="section-shell workflow-section__inner">
          <div class="section-heading">
            <p>能力闭环</p>
            <h2>从用户消息到 AI 回复，形成完整客服闭环</h2>
            <span> 消息流转、人工兜底和记录沉淀，构成完整的服务链路。 </span>
          </div>
          <figure
            class="feature-shot feature-shot--wide scroll-reveal reveal-right"
          >
            <img
              :src="workflowImage"
              alt="AI 客服中台完整服务闭环流程图"
              width="1693"
              height="929"
              loading="lazy"
              decoding="async"
              @load="handleImageLoad"
              @click="
                openPreview(workflowImage, 'AI 客服中台完整服务闭环流程图')
              "
            />
          </figure>
        </div>
      </section>

      <section id="features" class="feature-section section-shell">
        <div class="section-heading">
          <p>功能模块</p>
          <h2>后台模块覆盖客服运营关键配置</h2>
          <span>
            从渠道接入到知识维护，从模型供应商到回复记录，运营人员可以在一个后台完成基础客服链路配置。
          </span>
        </div>

        <div class="feature-grid">
          <article
            v-for="(item, index) in featureCards"
            :key="item.title"
            class="feature-card scroll-reveal reveal-fade"
            :data-delay="index + 1"
          >
            <div class="feature-card__icon">
              <component :is="item.icon" />
            </div>
            <h3>{{ item.title }}</h3>
            <p>{{ item.body }}</p>
            <span>{{ item.status }}</span>
          </article>
        </div>
      </section>

      <section id="screenshots" class="screenshots-section">
        <div class="section-shell">
          <div class="section-heading section-heading--center">
            <p>产品实拍</p>
            <h2>真实后台，所见即所得</h2>
            <span>
              渠道、机器人、知识库和回复记录，完整呈现在管理后台中。
            </span>
          </div>

          <div class="screenshots-grid">
            <article
              v-for="(shot, index) in productShots"
              :key="shot.label"
              class="screenshot-card scroll-reveal reveal-scale"
              :class="{ 'screenshot-card--wide': shot.size === 'wide' }"
              :data-delay="index + 1"
            >
              <figure>
                <img
                  :src="shot.image"
                  :alt="shot.title"
                  :width="shot.width"
                  :height="shot.height"
                  loading="lazy"
                  decoding="async"
                  @load="handleImageLoad"
                  @click="openPreview(shot.image, shot.title)"
                />
              </figure>
              <div class="screenshot-card__copy">
                <span>{{ shot.label }}</span>
                <h3>{{ shot.title }}</h3>
                <p>{{ shot.body }}</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section id="launch" class="launch-section section-shell">
        <div class="launch-section__copy">
          <div class="section-heading">
            <p>上线步骤</p>
            <h2>从零到接入公众号，四步上线</h2>
            <span>
              安装系统、配置模型、配置机器人、接入公众号，路径清晰可执行。
            </span>
          </div>
          <div class="launch-steps">
            <article
              v-for="(item, index) in launchSteps"
              :key="item.title"
              class="scroll-reveal reveal-fade"
              :data-delay="index + 1"
            >
              <span class="launch-steps__index">{{
                String(index + 1).padStart(2, "0")
              }}</span>
              <component :is="item.icon" />
              <h3>{{ item.title }}</h3>
              <p>{{ item.body }}</p>
            </article>
          </div>
        </div>
        <figure class="feature-shot scroll-reveal reveal-right">
          <img
            :src="launchImage"
            alt="AI 客服中台上线四步展示"
            width="1693"
            height="929"
            loading="lazy"
            decoding="async"
            @load="handleImageLoad"
            @click="openPreview(launchImage, 'AI 客服中台上线四步展示')"
          />
        </figure>
      </section>

      <section id="deployment" class="deployment-section">
        <div class="section-shell deployment-section__inner">
          <div class="deployment-section__copy">
            <div class="section-heading">
              <p>安全可控</p>
              <h2>关键配置安全保存，后台统一鉴权</h2>
              <span>
                敏感配置加密保存，后台接口统一鉴权，数据与模型密钥不外泄。
              </span>
            </div>

            <div class="terminal-window" aria-label="部署命令示例">
              <div class="terminal-window__bar">
                <span></span>
                <span></span>
                <span></span>
                <strong>deploy</strong>
              </div>
              <pre><code>$ docker compose up -d --build
db          healthy
server      api ready
admin-web   published :8080</code></pre>
            </div>
          </div>

          <div class="deploy-list">
            <article
              v-for="(item, index) in deployItems"
              :key="item.title"
              class="deploy-item scroll-reveal reveal-fade"
              :data-delay="index + 1"
            >
              <span>
                <component :is="item.icon" />
              </span>
              <div>
                <h3>{{ item.title }}</h3>
                <p>{{ item.detail }}</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section id="use-cases" class="usecase-section section-shell">
        <div class="section-heading section-heading--center">
          <p>适用场景</p>
          <h2>适合高频咨询、标准答案明确的业务场景</h2>
        </div>

        <div class="usecase-grid">
          <article
            v-for="(item, index) in useCases"
            :key="item.title"
            class="usecase-card scroll-reveal reveal-fade"
            :data-delay="index + 1"
          >
            <span>{{ String(index + 1).padStart(2, "0") }}</span>
            <h3>{{ item.title }}</h3>
            <p>{{ item.body }}</p>
          </article>
        </div>

        <div class="usecase-showcase">
          <figure class="usecase-showcase__item scroll-reveal reveal-scale">
            <img
              :src="usecaseGongzhonghaoImage"
              alt="公众号客服场景展示"
              width="1536"
              height="1024"
              loading="lazy"
              decoding="async"
              @load="handleImageLoad"
              @click="
                openPreview(usecaseGongzhonghaoImage, '公众号客服场景展示')
              "
            />
            <figcaption>公众号实际接入效果</figcaption>
          </figure>
          <figure
            class="usecase-showcase__item scroll-reveal reveal-scale"
            data-delay="2"
          >
            <img
              :src="usecaseCompareImage"
              alt="接入 AI 客服前后对比"
              width="1693"
              height="929"
              loading="lazy"
              decoding="async"
              @load="handleImageLoad"
              @click="openPreview(usecaseCompareImage, '接入 AI 客服前后对比')"
            />
            <figcaption>接入前后效果对比</figcaption>
          </figure>
        </div>
      </section>

      <section class="boundary-section section-shell">
        <div class="boundary-section__inner scroll-reveal reveal-fade">
          <Message />
          <div>
            <h2>更适合标准问答，不替代完整坐席系统</h2>
            <p>
              V1 重点是高频
              FAQ、基础售前咨询和轻量售后说明。复杂工单流转、多坐席排班、强审批流程或深度
              CRM 集成，建议作为后续扩展。
            </p>
          </div>
        </div>
      </section>

      <section class="footer-cta">
        <div class="section-shell footer-cta__inner scroll-reveal reveal-up">
          <div>
            <p>下一步行动</p>
            <h2>从一套完整的客服闭环开始</h2>
            <span
              >先接入一个渠道、配置一个机器人和一组 FAQ，就能跑通从用户消息到 AI
              回复的完整链路。</span
            >
          </div>
          <div class="footer-cta__actions">
            <a class="intro-button intro-button--ghost" :href="deployHref">
              <Document />
              查看部署说明
            </a>
          </div>
        </div>
      </section>
    </main>

    <Teleport to="body">
      <Transition name="lightbox">
        <div
          v-if="previewOpen"
          class="lightbox-overlay"
          @click.self="closePreview"
        >
          <img
            :src="previewSrc"
            :alt="previewAlt"
            class="lightbox-img"
            @click="closePreview"
          />
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
