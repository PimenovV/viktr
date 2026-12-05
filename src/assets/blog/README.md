# Blog images

Put images for posts here (JPG, PNG, WebP, SVG).

In a Markdown post, reference them from the site root:

```md
![Alt text](/assets/blog/my-photo.jpg)
```

or with the `img` shortcode (adds the `/viktr/` prefix and lazy-loading):

```njk
{% img "/assets/blog/my-photo.jpg", "Alt text" %}
```

Do not write `/viktr/` yourself — the build adds it.
