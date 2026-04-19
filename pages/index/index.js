'use strict';

const MAX_IMAGES = 6;
const POSTER_WIDTH = 540;
const POSTER_SCALE = 2;

Page({
  data: {
    title: '',
    content: '',
    tags: [],
    tagInput: '',
    defaultTags: ['二手闲置', '房屋出租', '招聘', '家政', '征婚'],
    location: '',
    titleCount: 0,
    contentCount: 0,
    images: [],
    showPreview: false,
    generatedPoster: '',
    isGenerating: false,
    isSaving: false,
    canSave: false,
    posterHeight: 600
  },

  onLoad() {
    this.setData({
      posterHeight: 600
    });
  },

  // 分享给好友
  onShareAppMessage(res) {
    if (res.from === 'button') {
      console.log('来自页面内转发按钮');
    }
    return {
      title: this.data.title || '邻里互助',
      path: '/pages/index/index',
      imageUrl: this.data.generatedPoster || ''
    };
  },

  // 获取地理位置
  getLocation() {
    wx.showLoading({ title: '正在获取位置...' });
    
    wx.getLocation({
      type: 'gcj02',
      success: (res) => {
        console.log('获取经纬度成功:', res);
        this.reverseGeocode(res.latitude, res.longitude);
      },
      fail: (err) => {
        console.error('获取位置失败:', err);
        wx.hideLoading();
        
        if (err.errMsg && err.errMsg.includes('auth deny')) {
          wx.showModal({
            title: '提示',
            content: '需要您授权位置权限，请在设置中开启',
            confirmText: '去设置',
            success: (res) => {
              if (res.confirm) {
                wx.openSetting();
              }
            }
          });
        } else {
          wx.showToast({ title: '获取位置失败，请重试', icon: 'none' });
        }
      }
    });
  },

  // 逆解析地址
  reverseGeocode(latitude, longitude) {
    const qqMapApi = 'https://apis.map.qq.com/ws/geocoder/v1/';
    const key = 'QJFBZ-B4AEL-D7EP6-EEAAW-DLK6V-PWFQN'; // 腾讯地图key
    
    wx.request({
      url: qqMapApi,
      data: {
        location: `${latitude},${longitude}`,
        key: key,
        get_poi: 0
      },
      success: (res) => {
        console.log('逆解析结果:', res);
        wx.hideLoading();
        
        if (res.data && res.data.status === 0) {
          const addressComponent = res.data.result.address_component;
          // 获取省市区街道四级地址
          const province = addressComponent.province;
          const city = addressComponent.city;
          const district = addressComponent.district;
          const street = addressComponent.street || addressComponent.town || '';
          const locationStr = `${province}${city}${district}${street}`;
          this.setData({ location: locationStr });
          wx.showToast({ title: '位置获取成功', icon: 'success' });
        } else {
          console.error('逆解析失败:', res.data);
          wx.showToast({ title: '解析地址失败', icon: 'none' });
        }
      },
      fail: (err) => {
        console.error('请求失败:', err);
        wx.hideLoading();
        wx.showToast({ title: '网络请求失败', icon: 'none' });
      }
    });
  },

  // 标题输入
  onTitleInput(e) {
    const value = e.detail.value;
    if (value.length <= 20) {
      this.setData({
        title: value,
        titleCount: value.length
      });
    }
  },

  // 正文输入
  onContentInput(e) {
    const value = e.detail.value;
    if (value.length <= 300) {
      this.setData({
        content: value,
        contentCount: value.length
      });
    }
  },

  // 标签输入
  onTagInput(e) {
    this.setData({
      tagInput: e.detail.value
    });
  },

  // 添加标签
  addTag() {
    const tag = this.data.tagInput.trim();
    if (!tag) {
      wx.showToast({ title: '请输入标签', icon: 'none' });
      return;
    }
    if (this.data.tags.includes(tag)) {
      wx.showToast({ title: '标签已存在', icon: 'none' });
      return;
    }
    if (this.data.tags.length >= 5) {
      wx.showToast({ title: '最多添加5个标签', icon: 'none' });
      return;
    }
    this.setData({
      tags: [...this.data.tags, tag],
      tagInput: ''
    });
  },

  // 删除标签
  deleteTag(e) {
    const index = e.currentTarget.dataset.index;
    const tags = this.data.tags.filter((_, i) => i !== index);
    this.setData({ tags });
  },

  // 选择默认标签
  selectDefaultTag(e) {
    const tag = e.currentTarget.dataset.tag;
    if (this.data.tags.includes(tag)) {
      wx.showToast({ title: '标签已添加', icon: 'none' });
      return;
    }
    if (this.data.tags.length >= 5) {
      wx.showToast({ title: '最多添加5个标签', icon: 'none' });
      return;
    }
    this.setData({
      tags: [...this.data.tags, tag]
    });
  },

  // 选择图片
  chooseImage() {
    const remain = MAX_IMAGES - this.data.images.length;
    if (remain <= 0) {
      wx.showToast({ title: '最多上传6张图片', icon: 'none' });
      return;
    }

    wx.chooseImage({
      count: remain,
      sizeType: ['original'], // 使用原图
      sourceType: ['album', 'camera'],
      success: (res) => {
        const tempFiles = res.tempFilePaths;
        const newImages = tempFiles.map(path => ({
          path: path,
          width: 0,
          height: 0
        }));

        const images = [...this.data.images];
        let loaded = 0;

        newImages.forEach((img, index) => {
          wx.getImageInfo({
            src: img.path,
            success: (info) => {
              newImages[index].width = info.width;
              newImages[index].height = info.height;
              loaded++;
              if (loaded === newImages.length) {
                this.setData({
                  images: images.concat(newImages)
                });
              }
            },
            fail: () => {
              loaded++;
              if (loaded === newImages.length) {
                this.setData({
                  images: images.concat(newImages)
                });
              }
            }
          });
        });
      }
    });
  },

  // 删除图片
  deleteImage(e) {
    const index = e.currentTarget.dataset.index;
    const images = this.data.images.filter((_, i) => i !== index);
    this.setData({ images });
  },

  // 生成海报
  async generatePoster() {
    if (!this.data.title) {
      wx.showToast({ title: '请输入标题', icon: 'none' });
      return;
    }

    if (this.data.isGenerating) return;

    this.setData({ 
      isGenerating: true,
      showPreview: true
    });

    try {
      const posterData = {
        title: this.data.title || '输入标题',
        content: this.data.content || '在此输入正文内容...',
        tags: this.data.tags,
        images: this.data.images
      };

      const posterPath = await this.drawPoster(posterData);
      this.setData({
        generatedPoster: posterPath,
        canSave: true,
        isGenerating: false
      });
    } catch (err) {
      console.error('生成失败:', err);
      wx.showToast({ title: '生成失败，请重试', icon: 'none' });
      this.setData({ isGenerating: false });
    }
  },

  // 绘制海报
  drawPoster(data) {
    return new Promise((resolve, reject) => {
      const headerHeight = 120;
      const titleHeight = data.title ? 80 : 0;
      const contentLines = this.calculateLines(data.content, 32, 476);
      const contentHeight = contentLines * 52;
      const tagsHeight = data.tags && data.tags.length > 0 ? 60 : 0;
      const imagesHeight = this.calculateImagesHeight(data.images);
      const footerHeight = 240;

      const totalHeight = headerHeight + titleHeight + contentHeight + tagsHeight + imagesHeight + footerHeight + 64;

      const canvasWidth = POSTER_WIDTH * POSTER_SCALE;
      const canvasHeight = Math.max(totalHeight, 800) * POSTER_SCALE;

      this.setData({ posterHeight: Math.max(totalHeight, 800) });

      const ctx = wx.createCanvasContext('posterCanvas', this);
      ctx.scale(POSTER_SCALE, POSTER_SCALE);

      // 背景色
      ctx.setFillStyle('#F1F5F9');
      ctx.fillRect(0, 0, POSTER_WIDTH, Math.max(totalHeight, 800));

      let y = 0;

      // 顶部 Banner 图片
      const bannerHeight = 110;
      ctx.drawImage('./banner.png', 0, 0, POSTER_WIDTH, bannerHeight);

      y = bannerHeight + 32;

      y = headerHeight + 62;

      // 用户标题
      if (data.title) {
        ctx.setFillStyle('#1E293B');
        ctx.setFontSize(40);
        ctx.setTextAlign('left');
        const titleLines = this.wrapText(data.title, 40, 476);
        titleLines.forEach((line, i) => {
          ctx.fillText(line, 32, y + i * 56);
        });
        y += titleLines.length * 56 + 24;
      }

      // 正文内容
      if (data.content) {
        ctx.setFillStyle('#475569');
        ctx.setFontSize(32);
        ctx.setTextAlign('left');
        const contentTextLines = this.wrapText(data.content, 32, 476);
        contentTextLines.forEach((line, i) => {
          ctx.fillText(line, 32, y + i * 48);
        });
        y += contentTextLines.length * 48 + 24;
      }

      // 标签
      if (data.tags && data.tags.length > 0) {
        const tagBgColor = '#6366F1';
        const tagTextColor = '#FFFFFF';
        let tagX = 32;
        const tagY = y;
        const tagHeight = 48;
        const tagPadding = 24;
        const tagGap = 16;

        data.tags.forEach((tag, i) => {
          const tagWidth = this.measureText(tag, 26) + tagPadding * 2;

          // 绘制标签背景
          ctx.setFillStyle(tagBgColor);
          this.roundedRect(ctx, tagX, tagY, tagWidth, tagHeight, tagHeight / 2);
          ctx.fill();

          // 绘制标签文字
          ctx.setFillStyle(tagTextColor);
          ctx.setFontSize(26);
          ctx.setTextAlign('center');
          ctx.fillText(tag, tagX + tagWidth / 2, tagY + tagHeight / 2 + 9);

          tagX += tagWidth + tagGap;
        });
        y += tagHeight + 16;
      }

      // 图片区域 - 从上到下罗列，按原图比例
      if (data.images.length > 0) {
        y += 16;
        const gap = 8;
        const padding = 32;
        const availableWidth = POSTER_WIDTH - padding * 2;
        
        data.images.forEach((img, i) => {
          if (img.width && img.height) {
            const ratio = img.width / img.height;
            const height = availableWidth / ratio;
            ctx.drawImage(img.path, padding, y, availableWidth, height);
            y += height + gap;
          } else {
            ctx.drawImage(img.path, padding, y, availableWidth, 200);
            y += 200 + gap;
          }
        });
      }

      // 底部二维码区域（固定在海报底部）
      y = Math.max(totalHeight, 800) - footerHeight;
      ctx.setFillStyle('#F1F5F9');
      ctx.fillRect(0, y, POSTER_WIDTH, footerHeight);

      // 二维码图片
      const qrSize = 160;
      const qrX = 40;
      const qrY = y + (footerHeight - qrSize) / 2;
      
      // 先绘制占位背景
      ctx.setFillStyle('#FFFFFF');
      this.roundedRect(ctx, qrX, qrY, qrSize, qrSize, 12);
      ctx.fill();
      
      // 绘制二维码
      ctx.drawImage('./imagema.jpg', qrX, qrY, qrSize, qrSize);

      // 右侧文字
      const textX = qrX + qrSize + 32;
      const textY = qrY + qrSize / 2;
      
      ctx.setFillStyle('#1E293B');
      ctx.setFontSize(32);
      ctx.setTextAlign('left');
      ctx.fillText('扫码进入', textX, textY - 10);
      
      ctx.setFillStyle('#6366F1');
      ctx.setFontSize(40);
      ctx.setTextAlign('left');
      ctx.fillText('我也发！', textX, textY + 40);

      ctx.draw(false, () => {
        wx.canvasToTempFilePath({
          canvasId: 'posterCanvas',
          x: 0,
          y: 0,
          width: canvasWidth,
          height: canvasHeight,
          destWidth: canvasWidth,
          destHeight: canvasHeight,
          fileType: 'jpg',
          quality: 0.8,
          success: (res) => {
            resolve(res.tempFilePath);
          },
          fail: (err) => {
            reject(err);
          }
        }, this);
      });
    });
  },

  // 文本换行计算
  wrapText(text, fontSize, maxWidth) {
    const chars = text.split('');
    let line = '';
    let lines = [];

    for (let char of chars) {
      const testLine = line + char;
      const metrics = this.measureText(testLine, fontSize);
      if (metrics > maxWidth && line) {
        lines.push(line);
        line = char;
      } else {
        line = testLine;
      }
    }
    if (line) lines.push(line);
    return lines;
  },

  // 测量文本宽度
  measureText(text, fontSize) {
    let width = 0;
    for (let char of text) {
      if (/[\u4e00-\u9fa5]/.test(char)) {
        width += fontSize;
      } else {
        width += fontSize * 0.5;
      }
    }
    return width;
  },

  // 绘制圆角矩形
  roundedRect(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + width - radius, y);
    ctx.arcTo(x + width, y, x + width, y + radius, radius);
    ctx.lineTo(x + width, y + height - radius);
    ctx.arcTo(x + width, y + height, x + width - radius, y + height, radius);
    ctx.lineTo(x + radius, y + height);
    ctx.arcTo(x, y + height, x, y + height - radius, radius);
    ctx.lineTo(x, y + radius);
    ctx.arcTo(x, y, x + radius, y, radius);
    ctx.closePath();
  },

  // 计算内容行数
  calculateLines(text, fontSize, maxWidth) {
    if (!text) return 0;
    return this.wrapText(text, fontSize, maxWidth).length;
  },

  // 计算图片网格布局
  calculateGridLayout(count) {
    const layouts = {
      1: { cols: 1, rows: 1 },
      2: { cols: 2, rows: 1 },
      3: { cols: 3, rows: 1 },
      4: { cols: 2, rows: 2 },
      5: { cols: 3, rows: 2 },
      6: { cols: 3, rows: 2 }
    };
    return layouts[count] || { cols: 1, rows: 1 };
  },

  // 计算最优图片布局
  calculateImageLayout(count, images) {
    const padding = 64; // 左右内边距
    const availableWidth = POSTER_WIDTH - padding;
    let cols, rows, cellWidth, cellHeight;

    switch (count) {
      case 1:
        // 单图：横长大图
        cols = 1;
        rows = 1;
        cellWidth = availableWidth;
        cellHeight = 300;
        break;
      case 2:
        // 两图：左右并排
        cols = 2;
        rows = 1;
        cellWidth = (availableWidth - 8) / 2;
        cellHeight = 200;
        break;
      case 3:
        // 三图：1大+2小
        cols = 2;
        rows = 2;
        cellWidth = (availableWidth - 8) / 2;
        cellHeight = 150;
        break;
      case 4:
        // 四图：2x2 网格
        cols = 2;
        rows = 2;
        cellWidth = (availableWidth - 8) / 2;
        cellHeight = cellWidth;
        break;
      case 5:
      case 6:
        // 五六图：2行，每行最多2张
        cols = 2;
        rows = Math.ceil(count / 2);
        cellWidth = (availableWidth - 8) / 2;
        cellHeight = 180;
        break;
      default:
        cols = 1;
        rows = 1;
        cellWidth = availableWidth;
        cellHeight = 200;
    }

    return { cols, rows, cellWidth, cellHeight };
  },

  // 判断图片是横图还是竖图
  isLandscapeImage(img) {
    if (img.width && img.height) {
      return img.width > img.height;
    }
    return false;
  },

  // 根据横竖图数量计算布局
  calculateSmartLayout(images, availableWidth) {
    const gap = 8;
    const halfWidth = (availableWidth - gap) / 2;
    
    // 统计横竖图数量
    let landscapeCount = 0;
    images.forEach(img => {
      if (this.isLandscapeImage(img)) {
        landscapeCount++;
      }
    });
    const portraitCount = images.length - landscapeCount;
    
    if (portraitCount >= 2) {
      // 2竖图或3竖图：上面一横，下面两竖
      // 计算高度
      const portraitHeight = Math.min(180, availableWidth * 0.6);
      const landscapeHeight = portraitHeight;
      
      return [
        { x: 0, y: 0, width: availableWidth, height: portraitHeight }, // 上横（第一张竖图）
        { x: 0, y: portraitHeight + gap, width: halfWidth, height: portraitHeight }, // 下左
        { x: halfWidth + gap, y: portraitHeight + gap, width: halfWidth, height: portraitHeight } // 下右
      ];
    } else if (landscapeCount >= 2) {
      // 1竖图或2横图：左边一竖，右边两横
      const portraitWidth = halfWidth;
      const landscapeHeight = Math.min(180, availableWidth * 0.5);
      
      return [
        { x: 0, y: 0, width: portraitWidth, height: landscapeHeight * 2 + gap }, // 左竖
        { x: portraitWidth + gap, y: 0, width: halfWidth, height: landscapeHeight }, // 右上一
        { x: portraitWidth + gap, y: landscapeHeight + gap, width: halfWidth, height: landscapeHeight } // 右下一
      ];
    } else {
      // 3竖图：上中下罗列
      const height = Math.min(180, availableWidth * 0.7);
      return [
        { x: 0, y: 0, width: availableWidth, height: height },
        { x: 0, y: height + gap, width: availableWidth, height: height },
        { x: 0, y: (height + gap) * 2, width: availableWidth, height: height }
      ];
    }
  },

  // 计算图片区域高度（从上到下罗列）
  calculateImagesHeight(images) {
    if (images.length === 0) return 0;
    const gap = 8;
    const padding = 32;
    const availableWidth = POSTER_WIDTH - padding * 2;
    
    let totalHeight = 0;
    images.forEach(img => {
      if (img.width && img.height) {
        const ratio = img.width / img.height;
        const height = availableWidth / ratio;
        totalHeight += height + gap;
      } else {
        totalHeight += 200 + gap;
      }
    });
    return totalHeight + 16;
  },

  // 保存海报
  savePoster() {
    if (!this.data.generatedPoster || this.data.isSaving) return;

    this.setData({ isSaving: true });

    wx.saveImageToPhotosAlbum({
      filePath: this.data.generatedPoster,
      success: () => {
        wx.showToast({ title: '保存成功', icon: 'success' });
        this.setData({ isSaving: false });
      },
      fail: (err) => {
        if (err.errMsg.includes('auth deny')) {
          wx.showModal({
            title: '提示',
            content: '需要您授权保存图片到相册',
            confirmText: '去授权',
            success: (res) => {
              if (res.confirm) {
                wx.openSetting();
              }
            }
          });
        } else {
          wx.showToast({ title: '保存失败', icon: 'none' });
        }
        this.setData({ isSaving: false });
      }
    });
  },

  // 预览大图
  previewImage() {
    if (this.data.generatedPoster) {
      wx.previewImage({
        urls: [this.data.generatedPoster],
        current: this.data.generatedPoster
      });
    }
  }
});
